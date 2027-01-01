# What is collected

Part of [Observability](../index.md). For `in-project` and `external`: both collect the same, in the same way.

## How it works

| Signal | What it is | Answers |
|---|---|---|
| **Metrics** | Numbers counted over time (requests, errors, latency) | *Is something wrong?* |
| **Traces** | The path of one request through every app and database call, with timings | *Where is it wrong?* |
| **Logs** | Events with details | *Why is it wrong?* |

Every log line written during a request carries that request's `trace_id`, so Grafana can jump from a metric spike to a slow trace, and from there to its exact log lines.

```mermaid
flowchart LR
  apps["Apps<br/>(logger + OpenTelemetry)"] -->|OTLP| collector["Collector<br/>filters and samples"]
  backups["Backup containers"] -->|OTLP| collector
  collector --> prometheus[("Prometheus<br/>metrics")] --> grafana["Grafana<br/>charts, search, alerts"]
  collector --> tempo[("Tempo<br/>traces")] --> grafana
  collector --> loki[("Loki<br/>logs")] --> grafana
  clients["Web and mobile apps"] -->|errors| glitchtip["GlitchTip"]
  grafana --> you["You"]
  glitchtip --> you
```

- **OpenTelemetry (OTel)** is the standard, and the libraries that produce and send the data. It stores nothing.
- It doesn't replace the logger: code calls the stack's logger, and OTel adds the trace IDs and also sends the lines (its "logs bridge"). The lines still go to stdout, for a quick look on
  the server.
- The **Collector** receives everything, removes what must not be stored and passes it on. Apps only know the Collector, so the storage can change without touching an app.

## Pages

| Page | Covers | Rules |
|---|---|---|
| [Traces and metrics](traces-and-metrics.md) | Names, OTel setup per stack, manual spans, sampling, business metrics | OBS-RES-*, OBS-TRC-*, OBS-MET-* |
| [Frontend and mobile errors](frontend-errors.md) | GlitchTip, what to report, React and Flutter setup, source maps, symbols | OBS-FE-* |
| [The stack](stack.md) | The Collector, retention, Grafana as code, the local stack | OBS-INFRA-* |
| [Alerts](alerts.md) | Default alerts for every app, thresholds, notifications, runbook links | OBS-ALERT-* |

## Templates

| Template | Copied to | Does |
|---|---|---|
| Put together by `guide update` | `infra/docker/compose.observability.yml` | A local Grafana stack in one container (OBS-INFRA-06) |
