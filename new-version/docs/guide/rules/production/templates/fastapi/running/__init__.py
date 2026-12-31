"""Keeps the app alive under load, and stops it cleanly.

The rules are PROD-STOP, PROD-LOAD and PROD-HEAVY of the guide.
"""

from .jobs import job_may_take, running_job
from .middleware import add_running
from .running import running

__all__ = ["add_running", "job_may_take", "running", "running_job"]
