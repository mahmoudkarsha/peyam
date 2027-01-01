# Health Checks

Part of [Observability](index.md).

## How they work

A health check is a URL that a platform calls to ask an app two separate questions:

| Check | Question | Used by |
|---|---|---|
| **Liveness** | "Is the process stuck?" | Kubernetes restarts the container when it fails |
| **Readiness** | "Can it serve requests now?" (its database is reachable) | Docker Compose start order (`service_healthy`); Kubernetes stops sending traffic while it fails |

Docker doesn't restart a container because a check fails; it restarts it when the
process exits (`restart: unless-stopped`). So on our servers readiness is the check that matters,
and liveness is there for platforms that restart on it.

The classic mistake is checking the database in liveness: one database blip, and every app is
restarted at once.

## OBS-HEALTH-01 Two endpoints on every backend

| Endpoint | Returns 200 when | Otherwise |
|---|---|---|
| `GET /health/live` | The process can answer. It checks nothing else | No answer (the process is stuck) |
| `GET /health/ready` | Every critical dependency of this app answers within 1 second | `503` |

- **OBS-HEALTH-01a** The paths are outside `/v1` and not in the OpenAPI spec (API-CON); they are
  for platforms, not clients.
- **OBS-HEALTH-01b** The body is `{ "status": "UP" }` or `{ "status": "DOWN" }`, without the list of
  checks, because it can be read from outside (OBS-HEALTH-03a).

## OBS-HEALTH-02 What readiness checks

- **OBS-HEALTH-02a** Only what this app can't work without and owns: its database, and the store of
  its sessions. Not a cache, and not what carries messages: without them, the app is slower, and
  messages wait in the outbox ([DATA-SCH-08](../data/schema-design.md)). Each check is the cheapest possible call (`SELECT 1`, a Mongo `ping`) with a 1 second
  timeout.
- **OBS-HEALTH-02b** Never other services or external APIs. When the payment provider is down, the
  orders API is still ready; the failing requests return `PAYMENT_UNAVAILABLE` (DES-ERR-03d).
  Checking them would take every app out at once.
- **OBS-HEALTH-02c** A failed check is logged at `WARN` with a message starting
  `readiness check failed` and the reason (OBS-LOG-04); the `NotReady` alert counts these lines
  (OBS-ALERT-01). The response doesn't carry the reason.

## OBS-HEALTH-03 Only readiness can be reached from outside

- **OBS-HEALTH-03a** Caddy lets the internet reach `/health/ready`, for the
  [check from outside](outside-check.md) (OBS-UP-02), and nothing else under `/health/`. The answer says only
  `UP` or `DOWN` there: the reason is in the log (OBS-HEALTH-02c).

  ```caddyfile
  {$API_HOST} {
  	@private {
  		path /health/*
  		not path /health/ready
  	}
  	respond @private 404
  	reverse_proxy api:3000
  }
  ```

- **OBS-HEALTH-03b** Health endpoints need no authentication (the platform can't log in) and are
  excluded from rate limiting.

## OBS-HEALTH-04 Compose uses readiness

Every backend's compose service has a `healthcheck` on `/health/ready` (DEP-LOCAL-04,
DEP-SRV-02), using a tool that exists in the image:

| Image | `test` |
|---|---|
| Node (Alpine) | `["CMD", "wget", "-q", "-O", "/dev/null", "http://127.0.0.1:3000/health/ready"]` |
| Python (slim, no curl or wget) | `["CMD", "python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health/ready', timeout=2)"]` |
| Java (`eclipse-temurin`, which has neither curl nor wget) | `["CMD", "curl", "-fsS", "-o", "/dev/null", "http://127.0.0.1:8080/health/ready"]`, with `apt-get install -y --no-install-recommends curl` in the Dockerfile |

```yaml
    healthcheck:
      test: ["CMD", "wget", "-q", "-O", "/dev/null", "http://127.0.0.1:3000/health/ready"]
      interval: 10s
      timeout: 3s
      start_period: 30s
      retries: 3
```

- **OBS-HEALTH-04a** `start_period` is the time in which a failed check doesn't count. It must be well above the longest start that was measured, also on a busy computer: otherwise `up --wait` stops with
  "unhealthy", although the app only needed longer. A generous value costs nothing for a healthy app, which counts as ready at its first good answer. Python gets 120 seconds, because loading a model can take a minute.

## OBS-HEALTH-05 Setup per stack

| Stack | How |
|---|---|
| NestJS | `@nestjs/terminus` in `src/shared/health/`: `MikroOrmHealthIndicator` or `MongooseHealthIndicator`, or a `SELECT 1` through Drizzle. The controller answers with only the status (OBS-HEALTH-01b). MikroORM's indicator says "not connected" until somebody calls `orm.connect()`, so the database module does it in `onModuleInit` |
| FastAPI | A small router in `src/<package>/shared/health/router.py` |
| Spring Boot | Actuator health probes, mapped to the same paths |

FastAPI:

```python
import asyncio
import logging

from fastapi import APIRouter, Response
from sqlalchemy import text

from myapp.shared.database import engine

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/health", include_in_schema=False)


@router.get("/live")
async def live() -> dict[str, str]:
    return {"status": "UP"}


@router.get("/ready")
async def ready(response: Response) -> dict[str, str]:
    try:
        async with asyncio.timeout(1):
            async with engine.connect() as conn:
                await conn.execute(text("SELECT 1"))
    except Exception:
        logger.warning("readiness check failed: database", exc_info=True)
        response.status_code = 503
        return {"status": "DOWN"}
    return {"status": "UP"}
```

Spring Boot (`application.yml`):

```yaml
management:
  endpoint:
    health:
      probes:
        enabled: true
      show-details: never
      group:
        live:
          include: livenessState
        ready:
          include: readinessState, db
  endpoints:
    web:
      base-path: /
      exposure:
        include: health
```

## OBS-HEALTH-06 Health calls stay out of telemetry

Health checks run every 10 seconds per container; recorded, they would bury real traffic.

- **OBS-HEALTH-06a** The Collector drops spans and request metrics of `/health/` (OBS-INFRA-02), one rule for
  every stack. Counted as requests, they would hide real errors, or look like errors themselves.
- **OBS-HEALTH-06b** Apps don't log successful health calls (OBS-LOG-05b already turns off request
  logging).

*Checked: the FastAPI router above returned 200 `UP` on both paths with a working database, and 503
`DOWN` on `/health/ready` (with the `WARN` line) and 200 on `/health/live` with a broken one; it is
not in the OpenAPI document. The tools per image were checked on `node:24-alpine` (wget),
`python:3.14-slim` and `eclipse-temurin:25-jre` (neither). The Spring Boot setup was run
with 4.1.1, without the `db` part: 200 on both paths, and 503 `OUT_OF_SERVICE` on `/health/ready` while the app
stops. The NestJS setup was not run.*
