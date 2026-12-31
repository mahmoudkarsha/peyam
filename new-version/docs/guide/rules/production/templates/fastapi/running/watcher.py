"""Looks at the app once a second.

It has a thread of its own, so it also sees when the event loop is blocked.
"""

import asyncio
import logging
import os
import threading
import time

from opentelemetry import metrics, trace

from .memory import give_back_free_memory, used_memory_percent
from .overload import Overload, Readings
from .settings import Limits
from .stopping import Stopping
from .tasks import RunningTasks

STEP_SECONDS = 0.1
LOOK_SECONDS = 1
BLOCKED_PAUSE_SECONDS = 10
# After the open requests were cut. With those 20 seconds, it is less than Docker's 30.
LEAVE_SECONDS = 5

logger = logging.getLogger(__name__)


class EventLoopDelay:
    """Measures how late the event loop starts its work.

    It asks for a sign of life, and looks at the clock.
    """

    def __init__(self, loop: asyncio.AbstractEventLoop) -> None:
        """Measures the given loop."""
        self._loop = loop
        self._asked: float | None = None
        self._worst = 0.0

    def step(self) -> int:
        """Asks again if the last question was answered.

        Returns:
            How many milliseconds the open question has been waiting.
        """
        asked = self._asked
        if asked is None:
            self._ask()
            return 0
        waiting = time.monotonic() - asked
        self._worst = max(self._worst, waiting)
        return round(waiting * 1000)

    def take_worst(self) -> int:
        """Returns the longest delay in milliseconds since the last call."""
        worst, self._worst = self._worst, 0.0
        return round(worst * 1000)

    def _ask(self) -> None:
        asked = time.monotonic()
        self._asked = asked
        try:
            self._loop.call_soon_threadsafe(self._answer, asked)
        except RuntimeError:  # The loop is closed: the app is leaving
            self._asked = None

    def _answer(self, asked: float) -> None:
        self._worst = max(self._worst, time.monotonic() - asked)
        self._asked = None


class Watcher:
    """Measures, and reports slow jobs, a blocked app and a stop that takes too long."""

    def __init__(
        self,
        limits: Limits,
        tasks: RunningTasks,
        overload: Overload,
        stopping: Stopping,
    ) -> None:
        """Connects the parts. Nothing runs before `start`."""
        self._limits = limits
        self._tasks = tasks
        self._overload = overload
        self._stopping = stopping
        self._last_blocked = float("-inf")
        self._has_reported_stop = False

    def start(self) -> None:
        """Starts watching the running event loop. The thread ends with the process."""
        delay = EventLoopDelay(asyncio.get_running_loop())
        threading.Thread(
            target=self._watch, args=(delay,), name="running-watcher", daemon=True
        ).start()

    def _watch(self, delay: EventLoopDelay) -> None:
        next_look = time.monotonic()
        while True:
            time.sleep(STEP_SECONDS)
            try:
                waiting_ms = delay.step()
                self._report_blocked(waiting_ms)
                self._watch_stop()
                self._report_slow_jobs()
                # While it is blocked, nobody can be refused. The look comes after it.
                is_blocked = waiting_ms > self._limits.blocked_ms
                if time.monotonic() >= next_look and not is_blocked:
                    next_look = time.monotonic() + LOOK_SECONDS
                    self._look(delay.take_worst())
            except Exception:  # Without the watcher, the app would be unprotected
                logger.exception("looking at the app failed")

    def _look(self, delay_ms: int) -> None:
        self._overload.look(
            Readings(self._read_memory(), delay_ms, self._tasks.open_requests)
        )
        self._restart_if_leaking()

    def _read_memory(self) -> int | None:
        """Reads the memory, near the limit without what Python has already freed."""
        percent = used_memory_percent()
        if percent is None or percent < self._limits.memory_percent - 10:
            return percent
        give_back_free_memory()
        return used_memory_percent()

    def _report_blocked(self, delay_ms: int) -> None:
        now = time.monotonic()
        if (
            delay_ms <= self._limits.blocked_ms
            or now - self._last_blocked < BLOCKED_PAUSE_SECONDS
        ):
            return
        self._last_blocked = now
        logger.warning(
            "app is blocked by its own code",
            extra={
                "event.name": "app.blocked",
                "delayMs": delay_ms,
                "runningTasks": self._tasks.summary(),
            },
        )

    def _report_slow_jobs(self) -> None:
        for job in self._tasks.take_slow_jobs():
            logger.warning(
                "job is slow",
                extra={
                    "event.name": "job.slow",
                    "job": job.read_name(),
                    **job.log_fields,
                    "durationMs": round(job.seconds * 1000),
                },
            )

    def _restart_if_leaking(self) -> None:
        seconds = self._overload.seconds_with_leak()
        if seconds is None or self._stopping.has_begun:
            return
        logger.error(
            "memory stays full without load, the app restarts",
            extra={
                "event.name": "app.memory_leak",
                "memoryPercent": used_memory_percent(),
                "durationSeconds": round(seconds),
            },
        )
        self._stopping.restart()

    def _watch_stop(self) -> None:
        """Reports what isn't finished in time, and ends an app that hangs."""
        limit = self._limits.stop_seconds
        if self._stopping.seconds > limit and not self._has_reported_stop:
            self._has_reported_stop = True
            self._report_unfinished()
        if self._stopping.seconds > limit + LEAVE_SECONDS:
            _leave_by_force(self._stopping.exit_code)

    def _report_unfinished(self) -> None:
        running = self._tasks.summary()
        if running:
            logger.warning(
                "app stops before everything is finished",
                extra={
                    "event.name": "app.stop_incomplete",
                    "openRequests": self._tasks.open_requests,
                    "runningTasks": running,
                },
            )


def _leave_by_force(exit_code: int) -> None:
    """Ends the process although a thread is still busy.

    Python would wait for the thread, until Docker kills the app.
    """
    for provider in (trace.get_tracer_provider(), metrics.get_meter_provider()):
        flush = getattr(provider, "force_flush", None)
        if flush is not None:
            flush(2000)
    logging.shutdown()
    os._exit(exit_code)
