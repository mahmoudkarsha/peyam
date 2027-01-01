"""Refuses requests while the app is overloaded, and keeps the list of open ones."""

import asyncio
import json
import logging
import os
from collections.abc import Sequence
from http import HTTPStatus
from typing import cast

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from opentelemetry import trace
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from .running import Running, running
from .tasks import RunningTask

RETRY_AFTER_SECONDS = 10
HEALTH = "/health/"
OPERATIONS = "/v1/operations/"

logger = logging.getLogger(__name__)


def add_running(app: FastAPI) -> None:
    """Protects the app.

    Call it after every other middleware, and add only CORSMiddleware after it. The last
    one that is added comes first. CORS has to come before this one, or a browser on
    another origin can't read the refusal.
    """
    app.add_middleware(RunningMiddleware, running=running)


class RunningMiddleware:
    """Comes right after CORS, and before login, body and routes (PROD-LOAD-03a)."""

    def __init__(self, app: ASGIApp, running: Running) -> None:
        """Wraps the app."""
        self._app = app
        self._running = running
        # With telemetry, slow requests are kept as traces (PROD-HEAVY-01).
        self._logs_slow_requests = (
            not os.environ.get("OTEL_EXPORTER_OTLP_ENDPOINT")
            or os.environ.get("OTEL_SDK_DISABLED", "").lower() == "true"
        )

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        """Handles one request, or the start of the app."""
        if scope["type"] == "lifespan":
            _check_order(scope["app"])
            self._running.watcher.start()
            await self._app(scope, receive, send)
        elif scope["type"] == "http":
            await self._answer(scope, receive, self._closing_when_stopping(send))
        else:
            await self._app(scope, receive, send)

    async def _answer(self, scope: Scope, receive: Receive, send: Send) -> None:
        path = scope["path"]
        if path.startswith(HEALTH):
            await self._answer_health(scope, receive, send)
        elif (
            not path.startswith(OPERATIONS) and self._running.overload.refuses_request()
        ):
            await _refuse(scope, send)
        else:
            await self._answer_and_note(scope, receive, send)

    def _closing_when_stopping(self, send: Send) -> Send:
        """Tells Caddy to use no connection again that the app is about to close."""

        async def send_or_close(message: Message) -> None:
            if (
                message["type"] == "http.response.start"
                and self._running.stopping.is_door_closed
            ):
                message["headers"] = [
                    *message.get("headers", ()),
                    (b"connection", b"close"),
                ]
            await send(message)

        return send_or_close

    async def _answer_health(self, scope: Scope, receive: Receive, send: Send) -> None:
        if self._running.stopping.has_begun and scope["path"] == f"{HEALTH}ready":
            await _send_json(
                send,
                HTTPStatus.SERVICE_UNAVAILABLE,
                "application/json",
                {"status": "DOWN"},
            )
        else:
            await self._app(scope, receive, send)

    async def _answer_and_note(
        self, scope: Scope, receive: Receive, send: Send
    ) -> None:
        status: int | None = None

        async def send_and_note(message: Message) -> None:
            nonlocal status
            if message["type"] == "http.response.start":
                status = message["status"]
            await send(message)

        with self._running.tasks.run(
            RunningTask(kind="route", read_name=lambda: _route(scope))
        ) as task:
            try:
                await self._app(scope, receive, send_and_note)
            except asyncio.CancelledError:
                # Our own stop ends here quietly: the watcher has logged it.
                if not self._running.stopping.has_begun:
                    raise
                if status is None:
                    await _send_cut_off(scope, send_and_note)
        self._report_if_slow(task, status)

    def _report_if_slow(self, task: RunningTask, status: int | None) -> None:
        duration_ms = round(task.seconds * 1000)
        if self._logs_slow_requests and duration_ms > self._running.limits.request_ms:
            logger.warning(
                "request was slow",
                extra={
                    "event.name": "request.slow",
                    "route": task.read_name(),
                    "status": status,
                    "durationMs": duration_ms,
                },
            )


def _route(scope: Scope) -> str:
    """Returns `GET /v1/orders/{id}`, never the real address: that has IDs in it."""
    path = getattr(scope.get("route"), "path", "(no route)")
    return f"{scope['method']} {path}"


async def _refuse(scope: Scope, send: Send) -> None:
    """Answers `OVERLOADED`, without touching anything else (PROD-LOAD-03a)."""
    problem = _problem(
        scope,
        HTTPStatus.SERVICE_UNAVAILABLE,
        "OVERLOADED",
        "Too much load at the moment",
    )
    await _send_problem(
        send, problem, [(b"retry-after", str(RETRY_AFTER_SECONDS).encode())]
    )


async def _send_cut_off(scope: Scope, send: Send) -> None:
    """Answers a request that took longer than a stop may take.

    Nobody knows how much of it was done, so the caller isn't told to try again.
    """
    problem = _problem(
        scope, HTTPStatus.INTERNAL_SERVER_ERROR, "INTERNAL_ERROR", "Unexpected error"
    )
    await _send_problem(send, problem, [])


def _problem(
    scope: Scope, status: HTTPStatus, code: str, title: str
) -> dict[str, object]:
    """Builds the Problem Details (DES-ERR-05), with the trace's ID (OBS-TRC-03c)."""
    problem: dict[str, object] = {
        "type": "about:blank",
        "title": title,
        "status": status,
        "instance": scope["path"],
        "code": code,
    }
    span = trace.get_current_span().get_span_context()
    if span.is_valid:
        problem["traceId"] = trace.format_trace_id(span.trace_id)
    return problem


async def _send_problem(
    send: Send, problem: dict[str, object], headers: list[tuple[bytes, bytes]]
) -> None:
    status = HTTPStatus(int(str(problem["status"])))
    await _send_json(send, status, "application/problem+json", problem, headers)


async def _send_json(
    send: Send,
    status: HTTPStatus,
    content_type: str,
    body: dict[str, object],
    headers: list[tuple[bytes, bytes]] | None = None,
) -> None:
    content = json.dumps(body).encode()
    about = [
        (b"content-type", content_type.encode()),
        (b"content-length", str(len(content)).encode()),
    ]
    await send(
        {
            "type": "http.response.start",
            "status": status.value,
            "headers": [*about, *(headers or [])],
        }
    )
    await send({"type": "http.response.body", "body": content})


def _check_order(app: FastAPI) -> None:
    """Stops the start when browsers on another origin couldn't read the refusal."""
    cors = _position(app, CORSMiddleware)
    if cors is None:
        return
    if cors > (_position(app, RunningMiddleware) or 0):
        raise RuntimeError("add CORSMiddleware after add_running()")
    exposed = cast(
        "Sequence[str]", app.user_middleware[cors].kwargs.get("expose_headers", ())
    )
    if "Retry-After" not in exposed:
        raise RuntimeError('CORSMiddleware needs expose_headers=["Retry-After"]')


def _position(app: FastAPI, wanted: object) -> int | None:
    """Returns the place of a middleware. The first one gets the request first."""
    classes: list[object] = [middleware.cls for middleware in app.user_middleware]
    return classes.index(wanted) if wanted in classes else None
