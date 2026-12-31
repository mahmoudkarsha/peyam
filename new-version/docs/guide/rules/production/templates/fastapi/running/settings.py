"""The numbers: when the app is overloaded, how long a stop takes, and what is heavy."""

import os
from dataclasses import dataclass, field


def _number(name: str, default: int) -> int:
    """Reads a whole number. A wrong one stops the app at its start."""
    return int(os.environ.get(name) or default)


@dataclass(frozen=True)
class Limits:
    """All limits of one app.

    The Compose files change the ones that have a variable (PROD-LOAD-02b).

    Attributes:
        memory_percent: Refuses above it, and accepts again 10 below it.
        delay_ms: Refuses when the app's own work starts later than this, and accepts
            again below a fifth of it.
        open_requests: Refuses above this many, and accepts again below three quarters.
        stop_seconds: How long open requests and jobs may take when the app stops.
        job_seconds: A job that runs longer is logged.
        result_rows: A query that gives more rows is logged.
        calm_seconds: How long everything must be below its lower limit before the app
            accepts again.
        leak_seconds: How long the memory may stay full before the app restarts.
        leak_open_requests: It only restarts with fewer open requests than this.
        blocked_ms: The app counts as blocked when its own work starts later than this.
        request_ms: A slower request is logged, when no traces are sent.
    """

    memory_percent: int = field(
        default_factory=lambda: _number("OVERLOAD_MEMORY_PERCENT", 85)
    )
    delay_ms: int = field(default_factory=lambda: _number("OVERLOAD_DELAY_MS", 500))
    open_requests: int = field(
        default_factory=lambda: _number("OVERLOAD_OPEN_REQUESTS", 200)
    )
    stop_seconds: int = field(
        default_factory=lambda: _number("STOP_TIMEOUT_SECONDS", 20)
    )
    job_seconds: int = field(default_factory=lambda: _number("HEAVY_JOB_SECONDS", 60))
    result_rows: int = field(default_factory=lambda: _number("HEAVY_RESULT_ROWS", 5000))
    calm_seconds: float = 5
    leak_seconds: float = 300
    leak_open_requests: int = 5
    blocked_ms: int = 500
    request_ms: int = 1000
