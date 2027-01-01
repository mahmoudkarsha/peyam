# Alerts

Part of [What is collected](index.md).

## How they work

Grafana runs a query every minute, for example "share of 5xx responses of `shop/api` over the last
5 minutes". When the result crosses a threshold for long enough (the "for" time), the alert fires
and Grafana sends a notification. Alerts that fire too often get ignored, so we alert on **what
users feel** (errors, slowness, the app being gone), not on causes (CPU, memory), which dashboards
show.

## OBS-ALERT-01 Default alerts cover every app

They are written once for all apps, in Grafana's `provisioning/alerting/` (OBS-INFRA-05), and look at the project, service and
environment of the data. So a new app is covered the moment it sends telemetry. The ready-made files are part of the
option `in-project`.

| Alert | Fires when | For | Heading in `production-down.md` |
|---|---|---|---|
| `ServiceDown` | A service that reported in the last day has sent nothing for 5 minutes | 5 min | `#an-app-is-down` |
| `NotReady` | The readiness check keeps failing (its `WARN` line, OBS-HEALTH-02c) | 5 min | `#an-app-is-down` |
| `HighErrorRate` | More than 2% of requests end in 5xx | 5 min | `#requests-fail` |
| `HighLatency` | p95 request duration above 1 second | 10 min | `#too-much-load` |
| `BackupTooOld` | A backup destination has had no good backup for 26 hours (DEP-BAK-08) | 10 min | `#the-backup-is-too-old` |
| `AppOverloaded` | An app refuses requests (PROD-LOAD) | 5 min | `#too-much-load` |
| `AppOverloadedOften` | It began to refuse 3 times within an hour | — | `#too-much-load` |
| `MemoryLeak` | An app restarted itself, because its memory stayed full without load (PROD-LOAD-05b) | — | `#too-much-load` |
| `JobTooSlow` | A job takes longer than its limit (PROD-HEAVY-02b) | — | `#too-much-load` |
| `DiskFilling` | The server's disk is 80% full (PROD-DISK-02) | — | `#the-disk-is-full` |
| `DiskAlmostFull` | It is 90% full: no more local backups (PROD-DISK-03) | — | `#the-disk-is-full` |
| `AttackMayHaveWorked`, `ManyFailedLogins`, `ManyDeniedAccesses` | An attack that reached something, guessed passwords, or tried numbers of others (ATTACK-SEE-02) | At once | `#somebody-attacks` |
| New frontend issue | GlitchTip sees an error it hasn't seen before | — | GlitchTip's own alert (OBS-FE) |

The queries (Prometheus names of the OTel metrics, OBS-MET-01). `<who>` is short for
`service_namespace, service_name, deployment_environment_name`:

```promql
# ServiceDown: services seen in the last day that send nothing now. It fires for up to a day, so an app that was
# removed on purpose is silenced in Grafana.
# Backup containers report only once an hour; BackupTooOld watches them.
count by (<who>) (last_over_time(target_info{service_name!~".*-backup"}[1d]))
  unless count by (<who>) (target_info)

# HighErrorRate
  sum by (<who>) (rate(http_server_request_duration_seconds_count{http_response_status_code=~"5.."}[5m]))
/ sum by (<who>) (rate(http_server_request_duration_seconds_count[5m]))
> 0.02

# HighLatency
histogram_quantile(0.95, sum by (<who>, le) (rate(http_server_request_duration_seconds_bucket[5m]))) > 1

# BackupTooOld. A destination that never got a backup reports 0, so it fires too.
time() - max by (<who>, backup_destination) (last_over_time(backup_last_success_timestamp_seconds[30d])) > 26 * 3600

# AppOverloaded
max by (<who>) (app_overload_active) > 0

# DiskFilling. The container sends its limits too, so both always agree. DiskAlmostFull has disk_urgent_percent.
max by (<who>) (last_over_time(disk_used_percent[90m])) >= max by (<who>) (last_over_time(disk_warn_percent[90m]))
```

```logql
# NotReady
sum by (<who>) (count_over_time({service_name=~".+"} |= "readiness check failed" [5m])) > 2

# AppOverloadedOften. MemoryLeak and JobTooSlow are the same, with app.memory_leak and job.slow.
sum by (<who>) (count_over_time({service_name=~".+"} | event_name="app.overloaded" [1h])) >= 3
```

For `NotReady` to work, every stack logs a failed readiness check with a message starting
`readiness check failed` (OBS-HEALTH-02c).

Loki and Prometheus write a dot as `_`: the log field `event.name` is `event_name` there, and the metric `job.duration` in seconds is `job_duration_seconds`. Fields such as `durationMs` stay as they are.

## OBS-ALERT-02 Per-app thresholds

An app with different needs (a report endpoint that is slow by design) overrides a default in the
alert rules file with its own rule for its `service_name`, and a comment giving the reason. The default rule
excludes that service, so the app isn't alerted twice.

## OBS-ALERT-03 Who is notified

- **OBS-ALERT-03a** Only `production` notifies. Staging and local alerts show in Grafana only.
  This is one notification policy routing on `deployment_environment_name="production"`.
- **OBS-ALERT-03b** One contact point to start (email, or a Telegram or Slack webhook). It is
  provisioned like everything else (OBS-INFRA-05); its secrets come from the stack's
  environment variables.
- **OBS-ALERT-03c** A fired alert sends one message when it starts and one when it resolves,
  not a reminder every few minutes (repeat interval 4 hours).

## OBS-ALERT-04 Every alert says what to do

Every alert rule has:

| Annotation | Content |
|---|---|
| `summary` | One line with the labels: `shop/api: 4.1% of requests fail with 5xx` |
| `dashboard_url` | The service's dashboard, filtered to the project, service and environment |
| `runbook_url` | The heading in the project's `production-down.md` that helps (DOC-RUN-03) |

The page has the same headings in every project, so one rule serves them all:

```text
$REPOSITORY_URL/blob/main/docs/runbooks/production-down.md#requests-fail
```

`REPOSITORY_URL` is a setting of Grafana. In a stack for many projects it ends with the project's name:
`https://github.com/<owner>/{{ $labels.service_namespace }}`. Each repo is then named after its `name` in `project.yml` (OBS-RES-01).
Every deployed project has that page ([PROD-DOWN-01](../../../rules/production/production-down.md)).

## OBS-ALERT-05 What doesn't alert

- **OBS-ALERT-05a** CPU and memory of apps: on dashboards, not alerts, unless they caused an
  outage before (then an ADR-backed rule for that app). An app that refuses requests is different: users feel that.
- **OBS-ALERT-05b** Single errors: one 5xx is a trace and a log line, not a page. GlitchTip's new-issue
  alert is the exception, because a new frontend crash is worth knowing about once.
- **OBS-ALERT-05c** The disk is the one exception for infrastructure, because a full one stops everything at once. The project's own server has `DiskFilling`
  and `DiskAlmostFull`. For a stack on a server of its own, whoever runs that server is told at 80% disk use.
