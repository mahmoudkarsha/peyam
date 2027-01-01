# Observability

What every project does so we can see what happens in it: structured logs, health checks, and a check from
outside. Traces, metrics, frontend errors and alerts, and where they are stored, are a choice:
[observability](../../choices/observability/index.md).

## Contents

| # | File | Covers | Rules |
|---|---|---|---|
| 1 | [Logging](logging.md) | The logger per stack, format, levels, what to log, what never to log | OBS-LOG-* |
| 2 | [Health checks](health.md) | Liveness and readiness, what readiness checks, compose health checks, setup per stack | OBS-HEALTH-* |
| 3 | [The check from outside](outside-check.md) | Who notices that the whole server is down | OBS-UP-* |

## Templates

| Template | Copy to | Does |
|---|---|---|
| [python/logging_setup.py](templates/python/logging_setup.py) | `src/<package>/shared/logging/setup.py` | JSON formatter, OTel trace IDs, redaction (OBS-LOG-02, 03, 06) |

## Enforcement

The print bans of OBS-LOG-01 are lint rules (QUAL-LINT). The rest is checked in review (QUAL-REV).
