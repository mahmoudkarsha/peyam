"""The list of what is running now: requests and jobs (PROD-HEAVY-05)."""

import threading
import time
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from contextvars import ContextVar
from dataclasses import dataclass, field
from typing import Literal, TypedDict

MOST_GROUPS = 20


class TaskGroup(TypedDict):
    """The tasks with one name, as they are in the log."""

    name: str
    count: int
    oldestSeconds: int  # noqa: N815 - field names in the log are camelCase (OBS-LOG-03)


@dataclass(eq=False)
class RunningTask:
    """One request or one job.

    Attributes:
        kind: The name of its field in the log, `route` or `job`.
        read_name: Gives the route or the job's name. The route is only known after the
            app has looked it up.
        slow_after: A job is logged when it runs longer than this many seconds.
        log_fields: What else the line about a slow job says.
    """

    kind: Literal["route", "job"]
    read_name: Callable[[], str]
    slow_after: float | None = None
    log_fields: dict[str, object] = field(default_factory=dict)
    started: float = field(default_factory=time.monotonic)

    @property
    def seconds(self) -> float:
        """How long it has been running."""
        return time.monotonic() - self.started

    @property
    def group(self) -> str:
        """Its name in the list of running tasks."""
        return f"job {self.read_name()}" if self.kind == "job" else self.read_name()


_current: ContextVar[RunningTask | None] = ContextVar("running_task", default=None)


def current_task() -> RunningTask | None:
    """Returns the request or job that the calling code belongs to."""
    return _current.get()


class RunningTasks:
    """Knows every request and job that is running.

    The event loop and the watcher's thread both use it.
    """

    def __init__(self) -> None:
        """Starts with an empty list."""
        self._tasks: set[RunningTask] = set()
        self._lock = threading.Lock()

    @contextmanager
    def run(self, task: RunningTask) -> Iterator[RunningTask]:
        """Keeps the task in the list for as long as the block takes."""
        token = _current.set(task)
        with self._lock:
            self._tasks.add(task)
        try:
            yield task
        finally:
            with self._lock:
                self._tasks.discard(task)
            _current.reset(token)

    @property
    def open_requests(self) -> int:
        """How many requests are open now."""
        return sum(task.kind == "route" for task in self._all())

    def summary(self) -> list[TaskGroup]:
        """Groups the tasks by name, the group with the oldest one first."""
        groups: dict[str, TaskGroup] = {}
        for task in sorted(self._all(), key=lambda task: task.started):
            name = task.group
            group = groups.setdefault(
                name, {"name": name, "count": 0, "oldestSeconds": int(task.seconds)}
            )
            group["count"] += 1
        return list(groups.values())[:MOST_GROUPS]

    def take_slow_jobs(self) -> list[RunningTask]:
        """Returns the jobs that have become slow since the last call."""
        slow = [
            task
            for task in self._all()
            if task.slow_after is not None and task.seconds > task.slow_after
        ]
        for task in slow:
            task.slow_after = None
        return slow

    def _all(self) -> list[RunningTask]:
        with self._lock:
            return list(self._tasks)
