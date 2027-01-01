"""Watches the size of results in an app with MongoDB (PyMongo, and so Beanie)."""

from collections.abc import Iterator
from contextlib import contextmanager
from contextvars import ContextVar

from pymongo.monitoring import (
    CommandFailedEvent,
    CommandListener,
    CommandStartedEvent,
    CommandSucceededEvent,
)

from .large_results import report_large_result
from .running import running

MOST_CURSORS = 1000

_is_read_in_parts: ContextVar[bool] = ContextVar("is_read_in_parts", default=False)


@contextmanager
def reading_in_parts() -> Iterator[None]:
    """Marks an export that handles one document after the other, and keeps none.

    MongoDB sends every large result in parts, so the driver can't see the difference.
    """
    token = _is_read_in_parts.set(True)
    try:
        yield
    finally:
        _is_read_in_parts.reset(token)


class MongoResults(CommandListener):
    """Counts the documents of each result: `AsyncMongoClient(event_listeners=[…])`."""

    def __init__(self) -> None:
        """Starts without open results."""
        self._documents: dict[int, int] = {}
        self._asked: dict[int, int] = {}

    def started(self, event: CommandStartedEvent) -> None:
        """Notes which result the next part belongs to: the answer doesn't say it."""
        if event.command_name == "getMore":
            self._asked[event.request_id] = event.command["getMore"]

    def succeeded(self, event: CommandSucceededEvent) -> None:
        """Counts the documents of one part."""
        result = self._asked.pop(event.request_id, None)
        cursor = event.reply.get("cursor")
        if not isinstance(cursor, dict) or _is_read_in_parts.get():
            return
        before = self._documents.pop(result, 0) if result is not None else 0
        part = cursor.get("firstBatch") or cursor.get("nextBatch") or []
        documents = before + len(part)
        if before <= running.limits.result_rows < documents:
            report_large_result(documents)
        if cursor["id"]:
            self._remember(cursor["id"], documents)

    def failed(self, event: CommandFailedEvent) -> None:
        """Forgets a part that never came."""
        self._asked.pop(event.request_id, None)

    def _remember(self, result: int, documents: int) -> None:
        self._documents[result] = documents
        if len(self._documents) > MOST_CURSORS:  # Results nobody read to the end
            del self._documents[next(iter(self._documents))]
