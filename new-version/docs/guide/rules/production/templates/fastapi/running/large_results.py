"""Reports a query that gives the app very many rows (PROD-HEAVY-04)."""

import logging

from .tasks import current_task

logger = logging.getLogger(__name__)


def report_large_result(rows: int) -> None:
    """Writes the log line, with the route or the job that asked."""
    task = current_task()
    source: dict[str, object] = {} if task is None else {task.kind: task.read_name()}
    logger.warning(
        "query gave very many rows",
        extra={"event.name": "result.large", "rows": rows, **source},
    )
