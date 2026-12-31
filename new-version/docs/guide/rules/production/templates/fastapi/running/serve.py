"""Starts the app with uvicorn, and stops it cleanly.

`python -m <package>.shared.running.serve <package>.main:app`

Uvicorn does most of a clean stop by itself: it closes its door, waits for the open
requests, and then ends the app's lifespan. This adds what it doesn't:

- The app knows at once that it stops. Otherwise it would hear it at the very end.
- Connections that Caddy keeps for later stay open for a moment. Uvicorn closes them at
  once, and a request that is just arriving on one would be lost.
- The time comes from `STOP_TIMEOUT_SECONDS`.
- The exit code is 0, or 1 when the app wants to be started again.
"""

import argparse
import asyncio
import logging
import math
import signal
import socket
import sys
import time
from types import FrameType

import uvicorn

from .running import running

UVICORN_FAILED_TO_START = 3
QUIET_SECONDS = 1
STEP_SECONDS = 0.05


class CleanServer(uvicorn.Server):
    """Uvicorn's server, which also tells the app that it stops."""

    def handle_exit(self, sig: int, frame: FrameType | None) -> None:
        """Runs when Docker's signal arrives."""
        running.stopping.begin()
        super().handle_exit(sig, frame)

    async def shutdown(self, sockets: list[socket.socket] | None = None) -> None:
        """Closes the door, answers what still arrives, and lets uvicorn do the rest."""
        for server in self.servers:
            server.close()
        running.stopping.is_door_closed = True
        await self._answer_last_requests()
        left = running.limits.stop_seconds - running.stopping.seconds
        self.config.timeout_graceful_shutdown = max(math.ceil(left), 0)
        await super().shutdown(sockets)

    async def _answer_last_requests(self) -> None:
        """Gives open connections a moment. Each answer now closes its connection."""
        end = time.monotonic() + QUIET_SECONDS
        while self.server_state.connections and time.monotonic() < end:
            await asyncio.sleep(STEP_SECONDS)


def _clean_line(record: logging.LogRecord) -> bool:
    """Drops uvicorn's error about cut requests, and the coloured copies of its lines.

    The first one is said by our own `app.stop_incomplete`, at the right level.
    """
    record.__dict__.pop("color_message", None)
    return not str(record.msg).startswith("Cancel %s running task(s)")


def _ignore(_sig: int, _frame: FrameType | None) -> None:
    """Takes the signal that uvicorn sends itself. The exit code would be 143."""


def _read_arguments() -> argparse.Namespace:
    """Reads the arguments, which have the same names as uvicorn's own."""
    parser = argparse.ArgumentParser()
    parser.add_argument("app")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--proxy-headers", action="store_true")
    parser.add_argument("--forwarded-allow-ips")
    return parser.parse_args()


def main() -> None:
    """Runs the app until it is asked to stop."""
    arguments = _read_arguments()
    config = uvicorn.Config(
        arguments.app,
        host=arguments.host,
        port=arguments.port,
        proxy_headers=arguments.proxy_headers,
        forwarded_allow_ips=arguments.forwarded_allow_ips,
        log_config=None,  # Its lines go through the app's own logger (OBS-LOG-02)
        access_log=False,  # OBS-LOG-05b
    )
    logging.getLogger("uvicorn.error").addFilter(_clean_line)
    for sig in (signal.SIGTERM, signal.SIGINT):
        signal.signal(sig, _ignore)
    server = CleanServer(config)
    server.run()
    sys.exit(running.stopping.exit_code if server.started else UVICORN_FAILED_TO_START)


if __name__ == "__main__":
    main()
