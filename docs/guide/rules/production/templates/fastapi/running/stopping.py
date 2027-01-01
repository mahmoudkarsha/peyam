"""Whether the app was asked to stop, and how it ends (PROD-STOP-01)."""

import os
import signal
import time


class Stopping:
    """Remembers that the app is stopping. `serve.py` begins it at Docker's signal.

    Attributes:
        exit_code: The app ends with it. With 1, Docker starts the app again.
        is_door_closed: No new connection is accepted. From now on, each answer closes
            its connection. Not earlier, or the callers would come back at once.
    """

    def __init__(self) -> None:
        """Starts with an app that isn't stopping."""
        self.exit_code = 0
        self.is_door_closed = False
        self._started: float | None = None

    @property
    def has_begun(self) -> bool:
        """Whether the app was asked to stop."""
        return self._started is not None

    @property
    def seconds(self) -> float:
        """How long the app has been stopping."""
        return 0 if self._started is None else time.monotonic() - self._started

    def begin(self) -> None:
        """Notes the moment at which the app was asked to stop."""
        if self._started is None:
            self._started = time.monotonic()

    def restart(self) -> None:
        """Asks the app to stop, as Docker does, which then starts it again."""
        self.exit_code = 1
        os.kill(os.getpid(), signal.SIGTERM)
