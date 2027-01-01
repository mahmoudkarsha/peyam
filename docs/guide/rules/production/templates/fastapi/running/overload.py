"""Decides when the app refuses requests, and when it accepts them (PROD-LOAD-02)."""

import logging
import threading
import time
from dataclasses import dataclass

from . import metrics
from .settings import Limits
from .tasks import RunningTasks

# One late start can be one long calculation, which is over. Two in a row are load.
LATE_LOOKS = 2

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class Readings:
    """What the app sees when it looks at itself.

    `memory_percent` is None without a memory limit.
    """

    memory_percent: int | None
    delay_ms: int
    open_requests: int


@dataclass
class _Refusal:
    """One time of refusing, from its beginning to its end."""

    started: float
    refused: int = 0
    calm_since: float | None = None
    full_since: float | None = None


class Overload:
    """Refuses above one limit, and accepts again below a lower one.

    With only one limit, it would change every second.
    """

    def __init__(self, limits: Limits, tasks: RunningTasks) -> None:
        """Starts by accepting everything."""
        self._limits = limits
        self._tasks = tasks
        self._refusal: _Refusal | None = None
        self._late_looks = 0
        self._last = Readings(None, 0, 0)
        self._lock = threading.Lock()
        metrics.show_overload(lambda: self.is_refusing)

    @property
    def is_refusing(self) -> bool:
        """Whether new requests and jobs have to wait."""
        return self._refusal is not None

    def look(self, readings: Readings) -> None:
        """Decides again, with new readings. The watcher calls it once a second."""
        with self._lock:
            self._last = readings
            is_late = readings.delay_ms > self._limits.delay_ms
            self._late_looks = self._late_looks + 1 if is_late else 0
            if self._refusal is None:
                self._begin_if_needed(readings)
            else:
                self._end_if_calm(self._refusal, readings)

    def refuses_request(self) -> bool:
        """Decides about one new request, and counts it if it is refused."""
        open_requests = self._tasks.open_requests
        with self._lock:
            if self._refusal is None and open_requests >= self._limits.open_requests:
                self._begin(
                    "open_requests",
                    Readings(
                        self._last.memory_percent, self._last.delay_ms, open_requests
                    ),
                )
            if self._refusal is None:
                return False
            self._refusal.refused += 1
        metrics.requests_refused.add(1)
        return True

    def seconds_with_leak(self) -> float | None:
        """Returns how long the memory has been full without load.

        Only once that is long enough for a restart, and None before.
        """
        with self._lock:
            refusal = self._refusal
            if refusal is None or refusal.full_since is None:
                return None
            seconds = time.monotonic() - refusal.full_since
            is_quiet = self._last.open_requests < self._limits.leak_open_requests
            return (
                seconds if is_quiet and seconds >= self._limits.leak_seconds else None
            )

    def _begin_if_needed(self, readings: Readings) -> None:
        limits = self._limits
        if _is_full(readings, limits.memory_percent):
            self._begin("memory", readings)
        elif self._late_looks >= LATE_LOOKS:
            self._begin("delay", readings)
        elif readings.open_requests > limits.open_requests:
            self._begin("open_requests", readings)

    def _begin(self, reason: str, readings: Readings) -> None:
        self._refusal = _Refusal(started=time.monotonic())
        self._note_memory(self._refusal, readings)
        logger.warning(
            "app is overloaded and refuses requests",
            extra={
                "event.name": "app.overloaded",
                "reason": reason,
                "memoryPercent": readings.memory_percent,
                "delayMs": readings.delay_ms,
                "openRequests": readings.open_requests,
                "runningTasks": self._tasks.summary(),
            },
        )

    def _end_if_calm(self, refusal: _Refusal, readings: Readings) -> None:
        self._note_memory(refusal, readings)
        now = time.monotonic()
        if not self._is_calm(readings):
            refusal.calm_since = None
        elif refusal.calm_since is None:
            refusal.calm_since = now
        elif now - refusal.calm_since >= self._limits.calm_seconds:
            self._refusal = None
            logger.info(
                "app accepts requests again",
                extra={
                    "event.name": "app.recovered",
                    "refusedRequests": refusal.refused,
                    "durationSeconds": round(now - refusal.started),
                },
            )

    def _is_calm(self, readings: Readings) -> bool:
        limits = self._limits
        return (
            not _is_full(readings, limits.memory_percent - 10, at_limit=True)
            and readings.delay_ms < limits.delay_ms / 5
            and readings.open_requests < limits.open_requests * 3 / 4
        )

    def _note_memory(self, refusal: _Refusal, readings: Readings) -> None:
        """Remembers since when the memory is full, until it is below the lower one."""
        if not _is_full(readings, self._limits.memory_percent - 10, at_limit=True):
            refusal.full_since = None
        elif refusal.full_since is None and _is_full(
            readings, self._limits.memory_percent
        ):
            refusal.full_since = time.monotonic()


def _is_full(readings: Readings, limit: float, *, at_limit: bool = False) -> bool:
    if readings.memory_percent is None:
        return False
    return readings.memory_percent > limit or (
        at_limit and readings.memory_percent == limit
    )
