"""Runs Procrastinate's worker inside the app: measured, and paused under load."""

import asyncio
import logging
import re
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from typing import Any

from procrastinate import App, JobContext

from .jobs import running_job
from .running import running

STEP_SECONDS = 0.5
RETRY_SECONDS = 5
QUEUED_AT = """
    SELECT max(at) AS queued_at FROM procrastinate_events
    WHERE job_id = %(job_id)s AND type IN ('deferred', 'deferred_for_retry')
"""

# Procrastinate writes "send-mail[7](to='…')": the arguments can be personal data.
ARGUMENTS = re.compile(r"(\[\d+\])\(.*\)", re.DOTALL)

logger = logging.getLogger(__name__)


class PausingWorker:
    """Takes jobs only while the app has room for them.

    Procrastinate can't pause a worker. So a pause ends the worker, which finishes the
    jobs it has, and a new one starts afterwards.
    """

    def __init__(self, app: App, options: dict[str, Any]) -> None:
        """Prepares the worker. Nothing runs before `run`."""
        self._app = app
        self._options = options
        self._jobs: set[asyncio.Task[Any]] = set()
        self._ending: set[asyncio.Task[None]] = set()

    async def run(self) -> None:
        """Works until the app is asked to stop, and until its jobs are done."""
        while not running.stopping.has_begun:
            if running.takes_jobs:
                await self._work_until_paused()
            await asyncio.sleep(STEP_SECONDS)
        await self._finish()

    async def _work_until_paused(self) -> None:
        worker = asyncio.create_task(
            self._app.run_worker_async(
                **self._options,
                install_signal_handlers=False,
                worker_middleware=[self._measure],
            )
        )
        while running.takes_jobs and not worker.done():
            await asyncio.wait({worker}, timeout=STEP_SECONDS)
        if worker.done():
            logger.error("worker ended, it starts again", exc_info=worker.exception())
            await asyncio.sleep(RETRY_SECONDS)
            return
        worker.cancel()  # It takes no new job, and finishes those it has
        self._ending.add(worker)
        worker.add_done_callback(self._ending.discard)

    async def _finish(self) -> None:
        """Waits for the last jobs, and gives back those that take too long."""
        while self._ending:
            if running.stopping.seconds > running.limits.stop_seconds:
                self._give_back_jobs()
            await asyncio.wait(set(self._ending), timeout=STEP_SECONDS)

    def _give_back_jobs(self) -> None:
        """Ends the jobs. Their retry strategy puts them back in the queue."""
        while self._jobs:
            self._jobs.pop().cancel()

    async def _measure(
        self,
        call_next: Callable[[], Awaitable[Any]],
        context: JobContext,
        _worker: object,
    ) -> Any:  # noqa: ANN401 - the job's own result
        """Wraps every job of the worker."""
        job = context.job
        task = asyncio.current_task()
        if task is not None:
            self._jobs.add(task)
            task.add_done_callback(self._jobs.discard)
        waited = await _waited_seconds(context)
        attempt = job.attempts + 1
        with running_job(
            job.task_name, str(job.id), attempt=attempt, waited_seconds=waited
        ):
            return await call_next()


def _hide_arguments(record: logging.LogRecord) -> bool:
    """Takes the arguments and results of jobs out of Procrastinate's log lines."""
    record.msg = ARGUMENTS.sub(r"\1", str(record.msg))
    for name in ("job", "jobs", "result"):
        record.__dict__.pop(name, None)
    return True


def _hide_arguments_in_logs(worker_name: str) -> None:
    for name in ("jobs", "worker", f"worker.{worker_name}"):
        logging.getLogger(f"procrastinate.{name}").addFilter(_hide_arguments)


async def _waited_seconds(context: JobContext) -> float:
    """Returns how long the job has waited since it was due."""
    due = context.job.scheduled_at
    if due is None:
        row = await context.app.connector.execute_query_one_async(
            QUEUED_AT, job_id=context.job.id
        )
        due = row["queued_at"]
    return (datetime.now(UTC) - due).total_seconds()


@asynccontextmanager
async def running_worker(app: App, **options: Any) -> AsyncIterator[None]:  # noqa: ANN401 - Procrastinate's options
    """Runs the worker next to the requests.

    For the app's lifespan, inside `app.open_async()`.

    Args:
        app: The Procrastinate app.
        options: Options for `run_worker_async`, such as `concurrency`.
    """
    _hide_arguments_in_logs(options.get("name") or "worker")
    worker = asyncio.create_task(PausingWorker(app, options).run())
    try:
        yield
    finally:
        running.stopping.begin()
        await worker
