"""Watches the size of results in an app with SQLAlchemy."""

from typing import Any

from sqlalchemy import event
from sqlalchemy.ext.asyncio import AsyncEngine

from .large_results import report_large_result
from .running import running


def watch_sqlalchemy_results(engine: AsyncEngine) -> None:
    """Looks at every result of the engine.

    A result that is read in parts (`stream`) has no size yet, and isn't reported.
    """

    def look(_connection: object, cursor: Any, *_others: object) -> None:  # noqa: ANN401 - each driver has its own class
        if cursor.description and cursor.rowcount > running.limits.result_rows:
            report_large_result(cursor.rowcount)

    event.listen(engine.sync_engine, "after_cursor_execute", look)
