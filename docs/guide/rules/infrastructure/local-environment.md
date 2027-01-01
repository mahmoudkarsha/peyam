# Local environment

Part of [Infrastructure and Deployment](index.md).

`infra/docker/` is for local machines only. Servers have their own Compose file ([servers](servers.md)).

## How it works

There are two ways to run a project on your own computer, for two different questions:

| | While you write code | Before you push |
|---|---|---|
| The question | Does my change work? | Do the images work together, as on a server? |
| Start | `scripts/dev-up.sh` | `scripts/build.sh`, then `scripts/up.sh` |
| Runs in Docker | Only what the apps need: databases, file storage, a mail catcher | Everything, with Caddy in front |
| The apps | Outside Docker, with their own command. A change shows at once | From images. A change needs a new build |
| Addresses | The databases, such as `localhost:5432` | The apps, from `http://localhost:8101` on. `up.sh` lists them |
| Stop | `scripts/dev-down.sh` | `scripts/down.sh` |

```mermaid
flowchart LR
  subgraph dev["scripts/dev-up.sh"]
    app1["api, with hot reload"] -->|"localhost:5432"| db1[("postgres")]
  end
  subgraph full["scripts/up.sh"]
    browser["Browser"] -->|"localhost:8101"| caddy --> app2["api"] --> db2[("postgres")]
    migrate -->|"first"| db2
    backup["postgres-backup"] --> db2
  end
```

The two have different names in Docker (`shop-dev` and `shop`), so each has its own data, and they can run at the same time.

Nobody writes these files by hand. The tool knows from `project.yml` which apps, databases and storage there are, and puts the
Compose files, the `Caddyfile` and `.env.example` together. The file for the server comes from the same blocks, so what
works here is what runs there.

A normal first day:

```bash
scripts/dev-up.sh         # makes .env from .env.example, builds the database's image, waits until it is ready
scripts/with-env.sh --owner api pnpm --dir apps/api migrate    # the migrations, with the database owner's login
scripts/seed.sh           # made-up data, so every screen has something to show
```

## DEP-LOCAL-01 `compose.dev.yml`: dependencies only

- `infra/docker/compose.dev.yml` starts only what the apps need (database, cache, file storage,
  workers written in another stack). The apps themselves run on the host with hot reload
  (`pnpm dev`, `./gradlew bootRun`, `uv run`, `flutter run`).
- Every published port is bound to `127.0.0.1` (`"127.0.0.1:5432:5432"`), so dependencies are
  never reachable from the network.
- Started and stopped with `scripts/dev-up.sh` and `scripts/dev-down.sh`.

## DEP-LOCAL-02 `compose.yml`: the full stack, production-like

- `infra/docker/compose.yml` runs everything from images (built by `scripts/build.sh` with the
  same Dockerfiles CI uses), behind Caddy, with production settings. It is for testing images,
  routing and start order before pushing; it is never deployed.
- The backup containers run here too. They write only the local copy (`REMOTE_BACKUP_OFF`, DEP-BAK-11), so a backup and a restore can be tried
  before they are needed ([backups](../backups/index.md)).
- Caddy is the only service with published ports (DEP-GW-02), except for the page of the [mail catcher](../design/email.md), which only this computer reaches, and the ports of gRPC, which Caddy doesn't pass on. Every app has a port of its own instead of a name such as
  `api.localhost`, so the browser treats them as one site and sends the login cookie.
- `up.sh` takes the images of the current commit, and says which ones are missing.
- Started and stopped with `scripts/up.sh` and `scripts/down.sh`.

## DEP-LOCAL-03 Overlays add optional parts

Optional add-ons (observability, admin tools) are separate files, `compose.<name>.yml`, layered
on top, never commented-out blocks in the main file. `scripts/up.sh <name>` starts with one:
`scripts/up.sh observability`.

## DEP-LOCAL-04 Health checks and start order

- Every long-running service has a `healthcheck`; backends check `/health/ready`
  ([OBS-HEALTH-04](../observability/health.md)).
- One-shot jobs (`migrate`, `<service>-init`) have `restart: "no"` and must exit 0.
- Dependencies use conditions: `service_healthy` for services, `service_completed_successfully`
  for one-shot jobs. Scripts start with `up -d --wait`, so "started" means "healthy".

## DEP-LOCAL-05 No secret fallbacks

Every setting that must be there is written `${NAME:?}`: Compose refuses to start when it is missing, and names it.
The values for this computer are in `.env.example`, and they say so (`local-only-…`), in case one ever turns up somewhere else.

## DEP-LOCAL-06 One `.env`

- There is one `.env` at the repo root, copied from `.env.example`. The scripts pass it with
  `--env-file .env`.
- Addresses that differ inside the Docker network (`DATABASE_URL` pointing at `postgres:5432`
  instead of `localhost:5432`) are overridden in `compose.yml`, so `.env` keeps the values for
  running apps on the host.
- When two backends need another value for the same setting, the second one's has the name of its folder in front:
  `DATABASE_URL` is for `apps/api`, and `BILLING_DATABASE_URL` for `apps/billing`. The code of billing reads `DATABASE_URL` too.
  [`scripts/with-env.sh`](../../../../scripts/with-env.sh) gives each backend its own values, also for its migrations. `seed.sh` uses it too:

```bash
scripts/with-env.sh api pnpm --dir apps/api dev
scripts/with-env.sh billing pnpm --dir apps/billing dev
scripts/with-env.sh --owner billing pnpm --dir apps/billing migrate
```

- **DEP-LOCAL-06a** Migrations need the **owner's** login, and the app must not have it ([DEP-MIG-02](../migrations/index.md)). In `.env` it has the name `MIGRATE_DATABASE_URL`. With `--owner`, the
  command gets it as `DATABASE_URL`, so its code is the same as on a server.

## DEP-LOCAL-07 Data lives in named volumes

Data is kept in named volumes. Deleting it is always explicit: `scripts/dev-down.sh --delete-data`
and `scripts/down.sh --delete-data` ask first. Without it, the data stays.

## DEP-LOCAL-09 The files follow `project.yml`

`guide update` puts these files together, and does it again after a new app, database or choice:

| File | Has |
|---|---|
| `infra/docker/compose.dev.yml` | The databases, the file storage, the mail catcher, and RabbitMQ or Kafka, as far as the project has them, with their ports on this computer |
| `infra/docker/compose.yml` | Every app that runs on a server of ours, and everything they need |
| `infra/docker/compose.observability.yml` | A local Grafana. Not with `observability: basic` |
| `infra/docker/caddy/Caddyfile` | A site for every app, the security headers, and what isn't for the outside |
| `infra/coolify/compose.yml`, `infra/server/compose.yml` | The same as `compose.yml`, for the server ([servers](servers.md)) |
| `lefthook.yml`, `Jenkinsfile` | The [checks before a commit](../code-quality/pre-commit-hook.md), and the [CI](../../choices/ci/index.md) when it is Jenkins |
| `.env.example` | Every variable that these files, the databases, the login and the emails need |

- **DEP-LOCAL-09a** A project MAY change them, for example to add a worker. From then on they are the project's own: `guide update` leaves
  them alone and says so.
- **DEP-LOCAL-09b** `guide show <file>` prints a file as the guide would write it now. After adding a database to a project with its own
  `compose.yml`, copy the new services from there.
- **DEP-LOCAL-09c** An app's own settings, such as the key of a payment provider, are added by the project: to the app's `environment` in the
  Compose files, and to `.env.example`.

## DEP-LOCAL-08 Enforced in CI

`guide check` fails when a `compose.dev.yml` port isn't bound to `127.0.0.1`, a
service other than `caddy` publishes ports in `compose.yml` (the mail catcher may, on `127.0.0.1`), or a service has neither a
`healthcheck` nor `restart: "no"`.

*Checked with Docker 29 on Windows, with stub apps: a login service, an API and a website, with Postgres (`database-per-app`), Valkey and
SeaweedFS:*

- *`dev-up.sh` was ready after 17 seconds, and `up.sh` after 25. The migrations ran before the apps, each as the owner of its database.*
- *Through Caddy, the API got only requests with a login, and never a forged `X-User-Token`. `/health/live` was hidden.*
- *All four backups were written. `down.sh` kept the data, and `--delete-data` deleted it only after a yes.*
- *`with-env.sh` and `seed.sh` with two backends and stand-ins for their commands: each one got the address of its own database.*
- *The mail catcher in the full stack, and `with-env.sh --owner` for the migrations of a NestJS app (2026-12-25).*
- *Docker accepted the files of three very different projects. Not run: MongoDB and the graph databases with these files, and Linux.*
