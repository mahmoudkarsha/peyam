"""The metrics about load and jobs.

Without telemetry in the project, OpenTelemetry throws them away.
"""

from collections.abc import Callable

from opentelemetry import metrics
from opentelemetry.metrics import CallbackOptions, Observation

JOB_SECONDS = [0.1, 0.5, 1, 5, 10, 30, 60, 120, 300, 600]

_meter = metrics.get_meter("running")

requests_refused = _meter.create_counter(
    "app.requests.refused",
    unit="{request}",
    description="Requests that were refused because the app was overloaded",
)
job_duration = _meter.create_histogram(
    "job.duration",
    unit="s",
    description="How long a job ran",
    explicit_bucket_boundaries_advisory=JOB_SECONDS,
)
job_wait = _meter.create_histogram(
    "job.wait",
    unit="s",
    description="How long a job waited in the queue",
    explicit_bucket_boundaries_advisory=JOB_SECONDS,
)


def show_overload(is_refusing: Callable[[], bool]) -> None:
    """Shows whether the app refuses requests now, as 0 or 1."""

    def read(_options: CallbackOptions) -> list[Observation]:
        return [Observation(int(is_refusing()))]

    _meter.create_observable_gauge(
        "app.overload.active", [read], description="1 while the app refuses requests"
    )
