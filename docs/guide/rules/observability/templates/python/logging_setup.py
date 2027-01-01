"""Logging setup (OBS-LOG-02, 03, 06): JSON lines on stdout, trace IDs from OpenTelemetry, no secrets or values.

Copy to src/<package>/shared/logging/setup.py and call setup_logging() first thing in main.py.
"""

import json
import logging
import sys
from datetime import UTC, datetime

from opentelemetry.instrumentation.logging import LoggingInstrumentor

REDACTED_KEYS = {"password", "token", "secret", "authorization", "cookie", "apikey", "api_key"}  # compared lowercased
LEVELS = {"WARNING": "WARN", "CRITICAL": "ERROR"}  # the names of OBS-LOG-04, the same in every stack
SAFE_TEXT = "a database error, its text is left out because it can have personal data in it"
_DATABASES = ("asyncpg", "psycopg", "pymongo", "sqlalchemy.dialects")
_NO_CONNECTION = {"OperationalError", "AutoReconnect", "ServerSelectionTimeoutError"}  # their text has no values
_STANDARD = set(logging.makeLogRecord({}).__dict__) | {"message", "asctime", "taskName"}
_OTEL = {"otelTraceID": "trace_id", "otelSpanID": "span_id", "otelServiceName": None, "otelTraceSampled": None}


def _redact(value):
    if isinstance(value, dict):
        return {k: "[REDACTED]" if k.lower() in REDACTED_KEYS else _redact(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_redact(v) for v in value]
    return value


def _hide_values(error: BaseException, seen: set[int]) -> None:
    """Takes the text out of a database's error and of its causes (OBS-LOG-06d).

    It changes the error itself, because every handler reads it again, also OpenTelemetry's.
    """
    if id(error) in seen:
        return
    seen.add(id(error))
    if hasattr(error, "hide_parameters"):  # SQLAlchemy's own, around the driver's
        error.hide_parameters = True
        error.statement = None
        _replace_text(error, getattr(error, "orig", None))
    elif type(error).__module__.startswith(_DATABASES):
        _replace_text(error, error)
    causes = [error.__cause__, error.__context__, getattr(error, "orig", None)]
    if isinstance(error, BaseExceptionGroup):
        causes.extend(error.exceptions)
    for cause in causes:
        if isinstance(cause, BaseException):
            _hide_values(cause, seen)


def _replace_text(error: BaseException, source: object) -> None:
    if type(error).__name__ in _NO_CONNECTION:
        return
    code = getattr(source, "sqlstate", None) or getattr(source, "code", None)
    constraint = getattr(source, "constraint_name", None) or getattr(
        getattr(source, "diag", None), "constraint_name", None
    )
    facts = [f"{name} {value}" for name, value in (("code", code), ("constraint", constraint)) if value]
    error.args = (", ".join([SAFE_TEXT, *facts]),)
    for name in ("detail", "hint"):  # asyncpg adds them to the text
        if getattr(error, name, None):
            setattr(error, name, None)


def _without_values(make_record):
    """Wraps the function that makes log records, so that no database error keeps its values."""

    def make(name, level, path, line, message, args, exc_info, *others, **more):
        parts = [message, *(args if isinstance(args, tuple) else ()), *(exc_info or ())]
        for part in parts:
            if isinstance(part, BaseException):
                _hide_values(part, set())
        return make_record(name, level, path, line, message, args, exc_info, *others, **more)

    return make


class JsonFormatter(logging.Formatter):
    def __init__(self, service_name: str) -> None:
        super().__init__()
        self.service_name = service_name

    def format(self, record: logging.LogRecord) -> str:
        line = {
            "timestamp": datetime.fromtimestamp(record.created, UTC).isoformat(timespec="milliseconds"),
            "level": LEVELS.get(record.levelname, record.levelname),
            "message": record.getMessage(),
            "service.name": self.service_name,
            "logger": record.name,
        }
        for key, value in record.__dict__.items():
            if key in _OTEL:
                if _OTEL[key] and value not in (None, "0", "00000000000000000000000000000000", "0000000000000000"):
                    line[_OTEL[key]] = value
            elif key not in _STANDARD:
                line[key] = value
        if record.exc_info:
            line["exception"] = self.formatException(record.exc_info)
        return json.dumps(_redact(line), default=str)


def setup_logging(service_name: str, level: str = "INFO") -> None:
    logging.setLogRecordFactory(_without_values(logging.getLogRecordFactory()))
    LoggingInstrumentor().instrument(set_logging_format=False, inject_trace_context=True)
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(JsonFormatter(service_name))
    logging.basicConfig(level=level, handlers=[handler], force=True)
