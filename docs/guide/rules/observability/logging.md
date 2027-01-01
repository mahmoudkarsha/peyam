# Logging

Part of [Observability](index.md).

## OBS-LOG-01 One logger per stack

| Stack | Logger | How OpenTelemetry hooks in |
|---|---|---|
| NestJS | pino, through `nestjs-pino` | `@opentelemetry/instrumentation-pino` |
| FastAPI | Python's built-in `logging` | `opentelemetry-instrumentation-logging` |
| Spring Boot | SLF4J + Logback (Spring Boot's default) | The OTel Java agent bridges Logback by itself |

- **OBS-LOG-01a** Code logs only through that logger. Printing is banned by lint:

  | Stack | Lint rule |
  |---|---|
  | TypeScript | oxlint `no-console: "error"` |
  | Python | Ruff `T20` (flake8-print) |
  | Java | PMD `SystemPrintln` and `AvoidPrintStackTrace` |
  | Dart | `avoid_print` |

- **OBS-LOG-01b** Each class or module gets its own named logger (`new Logger(OrdersService.name)`,
  `logging.getLogger(__name__)`, `LoggerFactory.getLogger(OrdersService.class)`), so a line shows
  where it came from.
- **OBS-LOG-01c** In NestJS that is `Logger` of `@nestjs/common`. `app.useLogger(app.get(Logger))`, with the `Logger` of `nestjs-pino`, sends its lines to pino. Its method for `INFO`
  is called `log`: there is no `info`.

## OBS-LOG-02 JSON lines on stdout

Every backend writes one JSON object per line to stdout. `docker logs` shows it; the
OTel SDK or agent also sends the same lines to the Collector (OBS-LOG-07). Apps never write log
files.

Every line has:

| Field | Value | Added by |
|---|---|---|
| `timestamp` | ISO 8601, UTC | The logger config |
| `level` | `ERROR`, `WARN`, `INFO`, `DEBUG` | The logger config |
| `message` | A short, constant sentence: `"order placed"` | The code |
| `service.name` | The app's folder name (`api`, `api-billing`), from `OTEL_SERVICE_NAME` | The logger config |
| `trace_id`, `span_id` | The current request's trace (missing outside a request) | OpenTelemetry |

Spring Boot's structured format uses its own names for the first fields (`@timestamp`); the lines
it sends through OTel are the same as every other stack's. The project (`service.namespace`,
OBS-RES-01) is added to the lines sent through OTel, not to stdout.

## OBS-LOG-03 Details are fields, not text

Values go in fields, and the message stays the same for every occurrence, so Grafana can count and
filter by them:

```ts
this.logger.log({ orderId, customerId }, "order placed");      // ✅
this.logger.log(`order ${orderId} placed for ${customerId}`);   // ❌
```

```python
log.info("order placed", extra={"orderId": order_id, "customerId": customer_id})
```

```java
log.atInfo().addKeyValue("orderId", orderId).addKeyValue("customerId", customerId).log("order placed");
```

A line that a dashboard, an alert or a runbook looks for has a fixed `event.name`, such as `app.overloaded`. Then its message can change without breaking them.

Field names are camelCase, like the API (API-DES-03). Objects are logged by ID, never whole: no
entities, DTOs, requests or responses in a log line.

## OBS-LOG-04 Levels

| Level | When | Example |
|---|---|---|
| `ERROR` | Someone must act: a request failed unexpectedly, a job died | `INTERNAL_ERROR` in the global error handler |
| `WARN` | Unexpected but handled; worth a look if it repeats | A retry succeeded on the third try; a deprecated API version was called |
| `INFO` | Business events and lifecycle: app started or stopped, order placed, payment received | |
| `DEBUG` | Details for finding a bug | The query a repository built |

- **OBS-LOG-04a** Production runs at `INFO`. The level is set by environment variable
  (`LOG_LEVEL`), so it can be raised without a new image.
- **OBS-LOG-04b** Expected business errors (DES-ERR codes with status 4xx) are not `ERROR`: the
  error handler logs them at `INFO`, or not at all, because the caller got a useful answer.

## OBS-LOG-05 What to log

- **OBS-LOG-05a** A failure is logged **once**, where it's handled: the global error handler
  (DES-ERR) or the job runner. Code that catches and rethrows doesn't log.
- **OBS-LOG-05b** No line per normal request. Traces record every request (OBS-TRC); access logs
  stay off in the apps.
- **OBS-LOG-05c** Errors are logged with the exception, so the stack trace is in the line:
  `logger.error({ err }, "…")`, `log.exception("…")`, `log.error("…", e)`.

## OBS-LOG-06 What is never logged

- **OBS-LOG-06a** Passwords, tokens, API keys, session IDs, card numbers, and personal data
  (emails, phone numbers, addresses, names, ID numbers). Personal data is referred to by ID.
- **OBS-LOG-06b** Each logger has a redaction list as a safety net, replacing these fields with
  `[REDACTED]` at any depth: `password`, `token`, `secret`, `authorization`, `cookie`, `apiKey`
  (plus the project's own).

  | Stack | Where |
  |---|---|
  | NestJS | pino's `redact` option (below) |
  | FastAPI | `REDACTED_KEYS` in the [logging setup template](templates/python/logging_setup.py) |
  | Spring Boot | No built-in field redaction: OBS-LOG-03's "by ID, never whole" and review are the protection |

- **OBS-LOG-06c** HTTP headers and bodies are never logged.
- **OBS-LOG-06d** The text of a database's error is never logged, because the values are in it: `Key (email)=(ana@example.com) already exists`, or `params: ana@example.com`. Its code,
  the name of the constraint and the place in our code are enough. Each logger does this by itself (OBS-LOG-07).

## OBS-LOG-07 Setup per stack

NestJS (`src/shared/logging/logging.module.ts`), with OpenTelemetry started before the app
(`node --import ./dist/instrumentation.js dist/main.js`):

```ts
// logging comes from src/config/logging.config.ts, the only place that reads LOG_LEVEL and OTEL_SERVICE_NAME (SEC-SECRET-05).
LoggerModule.forRoot({
  pinoHttp: {
    autoLogging: false, // OBS-LOG-05b
    quietReqLogger: true, // without it, every line of a request has its headers, with the session cookie (OBS-LOG-06c)
    level: logging.level, // LOG_LEVEL, or "info"
    messageKey: "message",
    timestamp: () => `,"timestamp":"${new Date().toISOString()}"`,
    base: { "service.name": logging.serviceName },
    formatters: { level: (label: string) => ({ level: label.toUpperCase() }) },
    redact: {
      paths: ["password", "token", "secret", "authorization", "cookie", "apiKey",
              "*.password", "*.token", "*.secret", "*.authorization", "*.cookie", "*.apiKey"],
      censor: "[REDACTED]",
    },
    serializers: { err: safeError }, // OBS-LOG-06d
    wrapSerializers: false, // without it, safeError gets a copy that isn't an Error any more, and every error is logged as {"type":"object"}
    hooks: { logMethod: withSafeText },
  },
}),
```

`safeError` and `withSafeText` are in [templates/nestjs/safe-error.ts](templates/nestjs/safe-error.ts). Copy it next to the module. It can't help when code writes the text into
a line of its own: `logger.error(error.message)`. Always log the error itself: `logger.error({ err: error }, "the export failed")`.

FastAPI: copy [templates/python/logging_setup.py](templates/python/logging_setup.py) and call
`setup_logging(os.environ["OTEL_SERVICE_NAME"], os.environ.get("LOG_LEVEL", "INFO"))` first thing
in `main.py`. It also takes the values out of database errors (OBS-LOG-06d). Pydantic's `ValidationError` still shows what was typed in, so never log one.

Spring Boot (`application.yml`), with the OTel Java agent attached (`-javaagent:`), which puts
`trace_id` and `span_id` in the MDC:

```yaml
logging:
  structured:
    format:
      console: logstash
  level:
    root: ${LOG_LEVEL:INFO}
spring:
  datasource:
    hikari:
      data-source-properties:
        logServerErrorDetail: false # no "Key (email)=(…)" (OBS-LOG-06d)
```

The agent sends the fields of a line, such as `event.name`, only when it is told to. The Compose files do that
(`OTEL_INSTRUMENTATION_COMMON_LOGGING_STRUCTURED_ATTRIBUTES_INCLUDED`).

The Collector address and service name come from the standard OTel environment variables
(`OTEL_SERVICE_NAME`, `OTEL_EXPORTER_OTLP_ENDPOINT`), set in the Compose files
([OBS-TRC-01](../../choices/observability/telemetry/traces-and-metrics.md)).

*Checked: the pino options above (pino 10.4, instrumentation-pino 0.73, sdk-node 0.303) and the
Python template (opentelemetry-sdk 1.46, instrumentation-logging 0.67b2) both printed
`trace_id` and `span_id` inside a span and `[REDACTED]` for nested `password` and `token`. Note
that the Python instrumentation needs `inject_trace_context=True`. The Spring Boot setup was not
run with the agent. `logServerErrorDetail: false` was, with a real duplicate address: it was in no line of the log, and with the default it was. An error such as
`invalid input syntax for type uuid: "…"` probably still shows its value. The Python template with twelve database errors (asyncpg, psycopg, SQLAlchemy, PyMongo): no address in any line. `safe-error.ts` with pino 10 and real errors of pg 8, Drizzle 0.45, MikroORM 7.2 and Mongoose: eight kinds, each with an email address in it. Without the file all
eight were in the log, with it none.*
