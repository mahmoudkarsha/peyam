# Observability: `external`

Part of [Observability](index.md). The option `external`: the project sends [what it collects](telemetry/index.md) to a stack that already runs somewhere else.

## How it works

```mermaid
flowchart LR
  shop["Project shop"] -->|"OTLP over HTTPS,<br/>with a token"| stack
  crm["Project crm"] -->|"OTLP over HTTPS,<br/>with a token"| stack
  subgraph stack ["The stack: its own server, or a service"]
    c["OTLP address"] --> g["Grafana"]
  end
```

The project knows three things about the stack: an address, a token, and the DSN of its frontends. Whether it is your own server or a paid service makes no difference to the project. All
projects are in one Grafana, told apart by their name (OBS-RES-01), and the monitoring keeps working when the project's server doesn't.

## OBS-INFRA-01 What the stack must offer

| Needed | Why |
|---|---|
| An OTLP address over HTTP and HTTPS, with a token, for logs, metrics and traces | OBS-INFRA-03 |
| `service.namespace`, `service.name` and `deployment.environment.name` as labels of metrics | Dashboards and alerts tell projects and environments apart by them |
| Traces: errors and slow ones are always kept | OBS-TRC-04 |
| The default [alerts](telemetry/alerts.md) for every project | OBS-ALERT-01 |
| An address that accepts the Sentry SDKs, for a project with a web or mobile app | OBS-FE-01 |
| Data is deleted after a fixed time | OBS-INFRA-04 |

- **OBS-INFRA-01a** `infra/README.md` says which stack it is, who gives access, and where the token comes from.
- **OBS-INFRA-01b** With a paid service, look first at what it costs per gigabyte and where it stores the data. Logs can hold personal data
  ([personal data](../../rules/security/personal-data.md)), so it is one of the companies in `docs/personal-data.md`.

**Do you want your own stack for all projects?** Then make it a project of its own, in a repo called `observability`, from the ready-made containers of
`in-project`. What is different there is on the page of that option (OBS-OWN-05).

## OBS-INFRA-03 How apps reach it

```sh
MONITORING_OFF=false
OTEL_EXPORTER_OTLP_ENDPOINT=https://otel.example.com
OTEL_EXPORTER_OTLP_HEADERS=Authorization=Bearer%20<token>
```

- **OBS-INFRA-03a** Every app and every backup container on a server has both variables, next to the names of OBS-RES-01. The space after `Bearer` is written `%20`.
- **OBS-INFRA-03d** They are needed while `MONITORING_OFF` is `false` ([OBS-CHOICE-02](index.md#obs-choice-02-a-server-can-switch-it-off)).
- **OBS-INFRA-03b** The token is a secret of the server (DEP-SRV-05). Each project SHOULD have its own, so one can be replaced without the others.
- **OBS-INFRA-03c** An app works normally when the stack can't be reached. It loses telemetry, never a request.
