# Traces and Metrics

Part of [What is collected](index.md).

## How they work

- **Traces.** A request entering an app starts a trace with a random `trace_id`. Each step inside it
  is a **span**: a name, a start time, a duration and attributes. `POST /v1/orders` contains
  `SELECT orders` (12 ms), `POST payments-api` (300 ms), `INSERT orders` (8 ms). When an app calls
  another, it sends the trace in the `traceparent` header (W3C Trace Context), so both apps' spans
  join one trace. Tempo stores traces; Grafana draws them as a waterfall.
- **Metrics.** The SDK keeps counters and histograms in memory (requests by route and status,
  request durations) and sends them every 60 seconds. Prometheus stores them; Grafana charts them
  and alerts watch them.

Almost everything comes from **automatic instrumentation**: HTTP in and out, database queries and
the runtime are measured without code changes.

## OBS-RES-01 Every app says who it is

Every app is identified by four resource attributes, set by environment variables in the Compose
files, never in code:

| Attribute | Value | Example |
|---|---|---|
| `service.namespace` | The project: `name` in `project.yml` (CLS-DECL-01) | `shop` |
| `service.name` | The app's folder name (STR-03d) | `api`, `api-billing` |
| `deployment.environment.name` | `local`, `staging` or `production` | `production` |
| `service.version` | The image tag being run (DEP-IMG) | `1.4.0` |

```sh
OTEL_SERVICE_NAME=api
OTEL_RESOURCE_ATTRIBUTES=service.namespace=shop,deployment.environment.name=production,service.version=1.4.0
```

One Grafana can serve many projects: every log line, trace and metric carries these attributes (in Prometheus as
`service_namespace`, `service_name` and `deployment_environment_name`). Dashboards filter by project, then service, then
environment.

## OBS-TRC-01 Setup per stack

| Stack | How | Started by |
|---|---|---|
| NestJS | `@opentelemetry/sdk-node` with `@opentelemetry/auto-instrumentations-node`, in `src/instrumentation.ts` | `node --import ./dist/instrumentation.js dist/main.js` |
| FastAPI | `opentelemetry-distro` and `opentelemetry-exporter-otlp`, plus the instrumentations `opentelemetry-bootstrap -a requirements` lists, as dependencies | `opentelemetry-instrument python -m myapp.shared.running.serve myapp.main:app …` |
| Spring Boot | The OpenTelemetry Java agent, copied into the image | `java -javaagent:/app/opentelemetry-javaagent.jar -jar app.jar` |

NestJS (`src/instrumentation.ts`):

```ts
import { NodeSDK } from "@opentelemetry/sdk-node";
import { getNodeAutoInstrumentations } from "@opentelemetry/auto-instrumentations-node";
import { register } from "import-in-the-middle/register-hooks.mjs";

// The app is ES modules. Without this hook, only what is loaded with `require` gives traces.
register();
new NodeSDK({
  instrumentations: [
    getNodeAutoInstrumentations({
      "@opentelemetry/instrumentation-fs": { enabled: false },
      "@opentelemetry/instrumentation-pg": {
        requireParentSpan: true, // or looking into the outbox all the time fills the traces
        requestHook: (span, { query }) => span.setAttribute("db.query.text", withoutValues(query.text)),
      },
    }),
  ],
}).start();

/** MikroORM writes the values into the text of a query, and they are personal data (OBS-TRC-01d). */
function withoutValues(sql: string): string {
  return sql.replaceAll(/'(?:[^']|'')*(?:'|$)|(?<![\w$"])\d+(?:\.\d+)?\b/g, "?");
}
```

`import-in-the-middle` is a dependency of the app too, because the code imports it by name.

- **OBS-TRC-01a** Everything else is configured by the standard `OTEL_*` environment variables, the
  same in every stack:

  | Variable | Value |
  |---|---|
  | `OTEL_SERVICE_NAME`, `OTEL_RESOURCE_ATTRIBUTES` | OBS-RES-01 |
  | `OTEL_EXPORTER_OTLP_ENDPOINT` | `in-project`: `http://otel-collector:4318`. `external`: the address of the stack, with a token (OBS-INFRA-03) |
  | `OTEL_EXPORTER_OTLP_PROTOCOL` | `http/protobuf` |
  | `OTEL_SDK_DISABLED` | On a server with `external`: the switch `MONITORING_OFF` ([OBS-CHOICE-02](../index.md#obs-choice-02-a-server-can-switch-it-off)) |
  | `OTEL_SEMCONV_STABILITY_OPT_IN` | `http` (FastAPI: emit only the current HTTP metric names). `guide update` writes it into the Compose files |

- **OBS-TRC-01b** Locally, with no Collector running, the variables are left out of `.env` or set
  `OTEL_SDK_DISABLED=true`; the app runs the same.
- **OBS-TRC-01c** The file-system instrumentation (NestJS) is off: it creates a span per file read.
- **OBS-TRC-01d** The text of a query in a trace has no values in it. They are personal data (OBS-LOG-06). Drizzle sends them separately, but MikroORM
  writes them into the text, so the set-up above takes them out.

## OBS-TRC-02 Manual spans only where automatic ones can't see

- **OBS-TRC-02a** A manual span wraps work that has no HTTP request of its own (a background job,
  a message handler, a scheduled task) or an important step worth seeing alone (a use case).
- **OBS-TRC-02b** Spans are named `<feature>.<action>`: `orders.cancel`, `billing.send-invoices`.
  Never put IDs in a span name; they go in attributes.
- **OBS-TRC-02c** Attributes are lowercase and dotted, prefixed by the entity: `order.id`,
  `customer.id`. Personal data and secrets never go in attributes (OBS-LOG-06).
- **OBS-TRC-02d** A failed span records the exception and sets status `ERROR`. The automatic HTTP
  span does this for unhandled errors; manual spans do it in their `catch`.

```ts
await tracer.startActiveSpan("orders.cancel", async (span) => {
  span.setAttribute("order.id", orderId);
  try {
    // …
  } catch (err) {
    span.recordException(err as Error);
    span.setStatus({ code: SpanStatusCode.ERROR });
    throw err;
  } finally {
    span.end();
  }
});
```

## OBS-TRC-03 The trace crosses every app

- **OBS-TRC-03a** Every call between our apps passes `traceparent`. The automatic HTTP
  instrumentation does it; code doesn't build its own HTTP clients around it (TECH-LIB).
- **OBS-TRC-03b** Messages on a queue carry `traceparent` in their headers, and the consumer
  continues the trace.
- **OBS-TRC-03c** Error responses with status 5xx include the trace ID in their Problem Details
  as `traceId`, so a client's error report (OBS-FE-03c) or a user's bug report leads to the trace in
  Grafana. Other responses don't expose it.

## OBS-TRC-04 Sampling

- **OBS-TRC-04a** Apps send every span (the SDK default). The Collector decides what to keep, so
  the policy is in one place.
- **OBS-TRC-04b** Locally and on staging the Collector keeps everything. In production it keeps
  every trace with an error or slower than 1 second, and 10% of the rest (tail sampling,
  OBS-INFRA).

## OBS-MET-01 Automatic metrics first

These come without code and cover what every service needs:

| Metric | Gives |
|---|---|
| `http.server.request.duration` | Rate, errors (by `http.response.status_code`) and duration per route: the RED metrics |
| `http.client.request.duration` | The same for calls to other services |
| `db.client.operation.duration` | Database calls (where the instrumentation supports it) |
| Runtime metrics (event loop, GC, memory, JVM threads) | The process's own health |

## OBS-MET-02 A few business metrics

- **OBS-MET-02a** An app adds a metric only for something worth a chart or an alert:
  `orders.placed`, `payments.failed`, `emails.sent`.
- **OBS-MET-02b** Names are lowercase and dotted, `<entity>.<event>` in the past tense, with a unit
  in braces for counts: `createCounter("orders.placed", { unit: "{order}" })`. Prometheus shows it
  as `orders_placed_total`.
- **OBS-MET-02c** The meter is created once per feature, in `infrastructure/` or the adapter that
  sees the event, not in the domain (the domain raises an event; an adapter counts it).

## OBS-MET-03 Labels never hold IDs

Each distinct label value creates a new series in Prometheus. Metric attributes only hold values
from a small, fixed set: `payment.method="card"`, `http.response.status_code=500`. IDs, emails,
URLs with IDs in them and free text never go on metrics; they belong on spans and logs.

*Checked: the NestJS setup above (sdk-node 0.303, auto-instrumentations-node 0.85) and FastAPI
with opentelemetry-distro 0.67b2 both exported `service.namespace` and `service.name` from the
environment, the HTTP server span, the manual `orders.place` span as its child with `order.id`,
`http.server.request.duration` and the `orders.placed` counter. FastAPI also exported the old
`http.server.duration` until `OTEL_SEMCONV_STABILITY_OPT_IN=http` (OBS-TRC-01a). With MikroORM 7.2 and
instrumentation-pg 0.80, an email address and a phone number were in `db.query.text` without the hook, and `?` with it.
The Java agent was not run.*
