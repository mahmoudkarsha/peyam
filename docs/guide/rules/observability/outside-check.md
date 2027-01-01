# The check from outside

Part of [Observability](index.md).

## How it works

Everything on a server stops together: the apps, and also the monitoring that runs next to them. A Grafana on a dead server sends no alert. So the simplest and most
important check runs **somewhere else**, and looks at the project as a user does: over the internet, through DNS, HTTPS and the gateway. That also catches an expired certificate
and a wrong DNS setting, which no check inside the server can see.

## OBS-UP-01 Every production project has one

- **OBS-UP-01a** With `observability: basic` or `in-project`, a production project MUST have a check from outside. With `external` it SHOULD have one, and it MUST when the
  stack is on the same server as the project.
- **OBS-UP-01b** It runs on another server than the project, at another company if possible. Any uptime service does it, and many have a free plan. A GlitchTip or an Uptime Kuma
  that you already run elsewhere does it too.

## OBS-UP-02 What it checks

| Address | Tells you |
|---|---|
| `https://<web host>/` | Visitors get the site |
| `https://<API host>/health/ready` | The API works, and reaches its database |

- **OBS-UP-02a** Every minute, or as often as the free plan allows. A message comes after **two** failures in a row, so one lost connection doesn't wake anybody.
- **OBS-UP-02b** It warns 14 days before the certificate expires, when the service can do that.
- **OBS-UP-02c** Staging isn't checked.

## OBS-UP-03 Somebody gets the message

It goes to a channel that the owner really looks at, and it is **tried once**: stop the app on staging or enter a wrong address, and wait for the message. `infra/README.md` says
which service it is, who has the login, and what to do: open `docs/runbooks/production-down.md` ([PROD-DOWN-01](../production/production-down.md)).
