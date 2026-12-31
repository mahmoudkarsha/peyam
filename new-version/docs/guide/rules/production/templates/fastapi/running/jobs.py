"""Measures jobs and messages, whatever library runs them (PROD-HEAVY-02)."""

from collections.abc import Iterator
from contextlib import contextmanager

from . import metrics
from .running import running
from .tasks import RunningTask, current_task


@contextmanager
def running_job(
    name: str, job_id: str, *, attempt: int = 1, waited_seconds: float | None = None
) -> Iterator[None]:
    """Wraps the work of one job.

    It is in the list of running tasks, measured, and logged when it is slow.

    Args:
        name: Name of the kind of job, `export-orders`. Never an ID.
        job_id: ID of this one job, for the log.
        attempt: 1 for the first try.
        waited_seconds: How long it waited in the queue, if the library knows.
    """
    if waited_seconds is not None:
        metrics.job_wait.record(max(waited_seconds, 0), {"job.name": name})
    task = RunningTask(
        kind="job",
        read_name=lambda: name,
        slow_after=running.limits.job_seconds,
        log_fields={"jobId": job_id, "attempt": attempt},
    )
    # A job that is given back at a stop is neither of the two: it raises a
    # CancelledError, which isn't an Exception.
    outcome = None
    with running.tasks.run(task):
        try:
            yield
            outcome = "done"
        except Exception:
            outcome = "failed"
            raise
        finally:
            if outcome is not None:
                metrics.job_duration.record(
                    task.seconds, {"job.name": name, "job.outcome": outcome}
                )


def job_may_take(seconds: float) -> None:
    """Gives the running job its own number, when it is slow by design.

    It is the first line of such a job.
    """
    task = current_task()
    if task is not None and task.kind == "job":
        task.slow_after = seconds
