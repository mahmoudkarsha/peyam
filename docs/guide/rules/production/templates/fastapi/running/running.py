"""The one object that knows how the app is doing."""

from .overload import Overload
from .settings import Limits
from .stopping import Stopping
from .tasks import RunningTasks
from .watcher import Watcher


class Running:
    """Its limits, its tasks, whether it refuses, and whether it stops."""

    def __init__(self, limits: Limits) -> None:
        """Connects the parts with the given limits."""
        self.limits = limits
        self.tasks = RunningTasks()
        self.overload = Overload(limits, self.tasks)
        self.stopping = Stopping()
        self.watcher = Watcher(limits, self.tasks, self.overload, self.stopping)

    @property
    def takes_jobs(self) -> bool:
        """Whether a worker may take the next job or message (PROD-LOAD-03d)."""
        return not (self.overload.is_refusing or self.stopping.has_begun)


running = Running(Limits())
