# Running in production

What a project needs once real people use it: before the first release, on a bad day, and under heavy load.

## How it works

Most trouble in production comes from a few causes: a new version, a full disk, too much load, or a server that is gone. None of them can be ruled
out. What can be decided beforehand is how much they hurt. That is what these pages are for, in three groups:

```mermaid
flowchart LR
  before["Before<br/>go-live checklist"] --> normal["Every day<br/>clean stops, limits,<br/>heavy tasks are seen"]
  normal --> bad["On a bad day<br/>one runbook to open"]
  bad -->|"the cause is written down"| before
```

The code protects the app by itself, for the first minutes. The runbooks are for the person or agent who comes next.

## Contents

| # | Page | Covers | Rules |
|---|---|---|---|
| 1 | [Going live](going-live.md) | The checklist before real people use it (1.0.0) | PROD-LIVE-* |
| 2 | [Production is down](production-down.md) | The one runbook to open first, how bad it is, what an agent may do | PROD-DOWN-* |
| 3 | [The server is lost](lost-server.md) | Everything back on a new server | PROD-LOST-* |
| 4 | [The disk fills up](full-disk.md) | What grows, the warnings, what may be cleaned | PROD-DISK-* |
| 5 | [Stopping an app cleanly](stopping.md) | A deploy without errors for users | PROD-STOP-* |
| 6 | [Overload](overload.md) | Refusing some requests, instead of failing for everybody | PROD-LOAD-* |
| 7 | [Heavy tasks](heavy-tasks.md) | Finding what makes an app slow or full | PROD-HEAVY-* |

Attacks are a page of [Security](../security/index.md), with the choice [attack-detection](../../choices/attack-detection/index.md).
