# The stack

Part of [What is collected](index.md). What holds for the stack that receives the data, whether it runs in the project or somewhere else.

## OBS-INFRA-02 The Collector

Every app sends to the Collector, never straight to a store. It:

- receives OTLP over HTTP (4318) and gRPC (4317),
- drops health-check spans and their `SELECT 1` (OBS-HEALTH-06a),
- looks at finished traces, and keeps every error, everything slower than 1 second, and `SAMPLING_PERCENTAGE` of the rest (OBS-TRC-04b; 10 in production, 100 elsewhere),
- sends metrics to Prometheus, traces to Tempo and logs to Loki, all over OTLP.

## OBS-INFRA-04 How long data is kept

| Data | Kept | Setting |
|---|---|---|
| Metrics | 30 days, or 5 GB | Prometheus: `--storage.tsdb.retention.time`, `--storage.tsdb.retention.size` |
| Traces | 7 days | Tempo: `block_retention`, in `backend_scheduler` and `backend_worker` |
| Logs | 14 days | Loki: `limits_config.retention_period`, with `compactor.retention_enabled` |
| Frontend errors | 30 days | GlitchTip: `GLITCHTIP_MAX_EVENT_LIFE_DAYS` |

- **OBS-INFRA-04a** Telemetry isn't backed up: losing it loses history, not data. Dashboards and alert rules are in git (OBS-INFRA-05).
- **OBS-INFRA-04b** GlitchTip's database is different, because the DSN of every frontend is in it. With a mobile app, back it up like any database (DEP-BAK): installed apps
  can't be given a new DSN.

## OBS-INFRA-05 Grafana is configured as code

- **OBS-INFRA-05a** Data sources, dashboards and alert rules are files in Grafana's `provisioning/` folder. Something made by clicking is exported into that folder before it counts as
  done.
- **OBS-INFRA-05b** The data sources link the signals: from a trace to its log lines, and from a log line to its trace.
- **OBS-INFRA-05c** Dashboards have the variables `namespace` (project), `service` and `environment`, in that order, so one dashboard serves every app and every project.

## OBS-INFRA-06 Locally: one container

On a developer's computer, a project runs Grafana's development image `grafana/otel-lgtm` (Collector, Prometheus, Tempo, Loki and Grafana in one container) when somebody wants to look at
traces. It isn't made for servers.

- **OBS-INFRA-06a** `scripts/up.sh observability` starts it next to the full stack, from `infra/docker/compose.observability.yml`. `guide update` writes that file, with
  every backend in it, also the second container of `worker: own-container`. A container that the project added itself needs the same lines there.
- **OBS-INFRA-06b** Without it, apps run with `OTEL_SDK_DISABLED=true` (OBS-TRC-01b).
- **OBS-INFRA-06c** Grafana is on port 3001, so it doesn't collide with an app on 3000.

*Not run: the local `otel-lgtm` container.*
