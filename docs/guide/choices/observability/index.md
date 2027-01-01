# Observability

**Choice, per project.** How much you see of a running project, and where that runs, on top of the logs and health checks every app has
([rules](../../rules/observability/index.md)). Setting: `observability:` in [`project.yml`](../../project-file.md).

| Option | What runs in the project | Choose it when |
|---|---|---|
| [`external`](external.md) (default) | Nothing extra. The apps send to a stack that already runs somewhere | You have many projects and want one Grafana, or you pay a service such as Grafana Cloud |
| `in-project` | Grafana, Prometheus, Loki, Tempo and the Collector, as containers next to the apps | One client on their own server, or the data has to stay there |
| `basic` (default for a prototype) | Nothing extra: logs on the server, health checks and a check from outside | A prototype or a small project |

## How it works

Three questions come up when something is wrong, and every option answers at least the first:

| Question | `basic` | `in-project`, `external` |
|---|---|---|
| **Is it down?** | A [check from outside](../../rules/observability/outside-check.md) sends you a message | The same, and alerts on errors and slowness before it is down |
| **What happened?** | You read the logs on the server, one container at a time | You search the logs of all apps together |
| **Where did it happen?** | You work it out from the logs | You follow one request through every app and query |

`in-project` and `external` collect exactly the same, in the same way. The difference is only where it goes:

```mermaid
flowchart LR
  subgraph project ["The project"]
    apps["Apps and backups"]
    own["in-project:<br/>its own stack"]
  end
  apps -->|"in-project"| own
  apps -->|"external"| other["A stack that<br/>many projects share"]
```

## OBS-CHOICE-01 The code doesn't know the option

- **OBS-CHOICE-01a** Apps send OpenTelemetry to one address, which comes from environment variables. Going from `in-project` to `external`, or back,
  changes the variables and the Compose file, and no code.
- **OBS-CHOICE-01b** Going from `basic` to one of the others adds the setup of [traces and metrics](telemetry/traces-and-metrics.md) to each app. The logs are already right.

## OBS-CHOICE-02 A server can switch it off

The option says what is built into the project. Whether a server uses it is a switch, because the stack may not be there yet when the first server is.

| `MONITORING_OFF` | `external` | `basic` |
|---|---|---|
| `false` | Everything is sent. The addresses, the token and the DSNs must be there | The backups and the disk report to their heartbeats, whose addresses must be there |
| `true` | Nothing leaves the server. The addresses may be missing, or stay there for later | No heartbeats |
| Nothing | Compose doesn't start, and Coolify marks it as required | The same |

- **OBS-CHOICE-02a** Logs on the server and health checks have no switch.
- **OBS-CHOICE-02b** While it is on and an address is missing, somebody must notice. The backup containers stop and name it, and a web app without its DSN never becomes healthy.
- **OBS-CHOICE-02c** The apps get it as `OTEL_SDK_DISABLED`, which every OpenTelemetry SDK knows. So no app has code for it. This is also why the switch says `OFF`.
- **OBS-CHOICE-02d** In production it SHOULD be `false`. With `true` nobody hears about errors, a full disk or a backup that stopped. `docs/go-live.md` then says who decided that and until when.
  The [check from outside](../../rules/observability/outside-check.md) stays required.
- **OBS-CHOICE-02e** `in-project` has no such switch: its containers are part of the server. A mobile app has its DSN built in, so it has none either.

## Pages for `in-project` and `external`

| Page | Covers | Rules |
|---|---|---|
| [What is collected](telemetry/index.md) | How logs, metrics and traces belong together | |
| [Traces and metrics](telemetry/traces-and-metrics.md) | Names, setup per stack, manual spans, sampling, business metrics | OBS-RES, OBS-TRC, OBS-MET |
| [Frontend and mobile errors](telemetry/frontend-errors.md) | GlitchTip, React and Flutter setup, source maps, symbols | OBS-FE |
| [The stack](telemetry/stack.md) | The Collector, how long data is kept, Grafana as code, the local stack | OBS-INFRA |
| [Alerts](telemetry/alerts.md) | Default alerts, thresholds, who is told, runbooks | OBS-ALERT |
