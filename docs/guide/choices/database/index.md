# Databases

**Choice, per app** of type `backend`. Setting: `database:` in [`project.yml`](../../project-file.md).
An app may use several: `database: [postgres, mongodb]`. The rules on this page are the same for all of them. More rules apply when

- one backend uses [several databases](several.md), or
- several backends use the same kind: then `databases:` says how they share it.

| Option | Choose it when |
|---|---|
| [`postgres`](postgres/index.md) (default) | Always, unless an ADR says otherwise (TECH-FW-02) |
| `mongodb` | The data has no fixed shape, or is more than one Postgres server handles. Needs an ADR |
| `timescale` | Very many measurements over time, with an ADR that names `DATA-TIME-01`. It is Postgres with an extension, so it replaces `postgres` in that app |
| `pgvector` | Search by meaning, always next to `postgres` or `timescale`, with an ADR that names `DATA-VECTOR-01`. It is an extension in the same database |
| [`valkey`, `redis`](in-memory/index.md) | A cache, queues, sessions or counters, with an ADR that names `DATA-MEM-01` |
| `arcadedb`, `memgraph` | Questions over many steps of relationships, with an ADR that names `DATA-GRAPH-01` |
| `none` | The app keeps no data of its own. It goes with nothing else |

Tables and columns are in [data](../../rules/data/index.md), and backups in
[backups](../../rules/backups/index.md).

## How it works

### One database container per project

Each project brings its own database: a container defined in the project's compose files, with its
own data volume. The same definition runs on a laptop, on staging and in production.

```mermaid
flowchart LR
  subgraph project["One project on a server"]
    migrate["migrate (one-shot)"] -->|shop_owner| pg[("postgres")]
    api["api"] -->|shop_app| pg
    backup["postgres-backup"] -->|shop_backup| pg
    pg --- vol[/"volume postgres-data"/]
  end
  backup --> dest["local folder + remote bucket"]
```

The alternatives are one big server shared by all projects, or a database created by hand in
a server's admin page. We use neither, because:

- **Projects can't hurt each other.** A slow query, a full disk or a major upgrade in one project
  never touches another.
- **Everything is in git.** Version, extensions, roles and backups can be read, reviewed and
  rebuilt on a new server. What was clicked together in a UI can't.

The price is some memory per project (an idle Postgres needs roughly 50 MB), which is cheap.

### What happens on the first start

The official database images look at the data volume when they start:

- **Empty volume:** create the database, then run every script in `/docker-entrypoint-initdb.d/`,
  once.
- **Volume with data:** just start. The scripts are **not** run again, even when they changed.

That's why there are two tools for changing a database, and mixing them up is the classic mistake:

| | `init.sh` / `init.js` | Migrations (DEP-MIG) |
|---|---|---|
| Runs | Once, on an empty volume | On every deploy, each migration once |
| Runs as | The administrator | The project's owner role |
| Creates | Roles, grants, extensions that need an administrator | Tables, indexes, data changes |
| Changing it later | Only affects new environments | Reaches every environment |

### Why four logins

| Login | Used by | Can | Can't |
|---|---|---|---|
| Administrator (`postgres`, `root`) | `init`, and people restoring a backup | Everything | — |
| `<db>_owner` | `migrate` | Create and change tables | Touch other databases or roles |
| `<db>_app` | The apps | Read and write rows | Change or drop tables |
| `<db>_backup` | The backup container | Read everything | Write anything |

If someone finds an SQL injection in the app, they get `shop_app`: bad, but they can't drop
tables, create logins or switch off the backups. If the backup container's password leaks,
nobody can change data with it.

## DEP-DB-01 Every project has its own database

- **DEP-DB-01a** The database is a service in the project's compose files (`postgres`, or `mongo`
  with its ADR, DATA-MONGO-01). It is never shared between projects, and never one created by
  hand in a server's admin page.
- **DEP-DB-01b** Staging and production are separate environments (DEP-SRV-01), so they have separate
  containers, volumes and passwords.

## DEP-DB-02 `infra/docker/<database>/` holds a Dockerfile and an init script

```text
infra/docker/
├── postgres/
│   ├── Dockerfile      # pinned base image, extensions, security updates
│   ├── init.sh         # the first start: the backup login, then add-app.sh for each backend
│   ├── add-app.sh      # the logins and the place of one backend (DEP-DB-08)
│   └── add-viewer.sh   # the login of the database viewer, only when there is one (DEP-VIEW-05)
└── mongo/              # only with the ADR
    ├── Dockerfile
    ├── entrypoint.sh   # writes the replica set's key file from the environment
    ├── gosu.sh         # replaces the image's outdated gosu (DEP-DB-02c)
    ├── init.js         # the first start: the backup login, then users.js for each backend
    ├── limits.js       # the time limit for queries. The health check runs it (PROD-HEAVY-03)
    ├── users.js        # the logins and the place of one backend (DEP-DB-08)
    ├── add-app.sh      # the same, by hand for a backend that comes later
    └── add-viewer.sh   # the viewer's login, by hand for a database that already has data
```

- **DEP-DB-02a** Copy them from [templates/docker/postgres/](../../../../infra/docker/postgres/Dockerfile)
  and templates/docker/mongo/. They work for any project:
  names come from `DB_NAME`.
- **DEP-DB-02b** The base image is pinned (DEP-IMG-01). An extension that isn't in the stock image
  is built in the Dockerfile, as in the one of pgvector. `DB_EXTENSIONS` names the ones
  to create.
- **DEP-DB-02c** The Dockerfile installs pending security updates and replaces `gosu`. Without
  that, the stock Postgres image fails our own scan (SEC-DEP-02).

## DEP-DB-03 Init creates logins, migrations do the rest

- **DEP-DB-03a** The init script creates the three project logins above, their grants, and
  extensions that need an administrator. The apps' logins get a time limit for their queries
  ([PROD-HEAVY-03](../../rules/production/heavy-tasks.md)). Nothing else: no tables, no data.
- **DEP-DB-03b** The database is named after the project in snake_case: `DB_NAME=shop`, and
  `my-shop` becomes `my_shop`.
- **DEP-DB-03e** With several backends, each has its own logins and its own place. How they share is a choice
  (DEP-DB-08).
- **DEP-DB-03c** Passwords come from the environment, one per login, without defaults:
  `POSTGRES_PASSWORD`, `DB_OWNER_PASSWORD`, `DB_APP_PASSWORD`, `DB_BACKUP_PASSWORD`. The first is
  given only to the database container, never to an app.
- **DEP-DB-03d** A change to the init script doesn't reach databases that already exist. Make the
  same change there too: in a migration when the owner role is allowed to, otherwise by hand as
  the administrator, on staging first, noted in the release.

## DEP-DB-04 Running it

`guide update` writes the services into every Compose file of the project ([DEP-LOCAL-09](../../rules/infrastructure/local-environment.md)).

- **DEP-DB-04a** The image is the project's own, `${IMAGE_PREFIX}postgres:${IMAGE_TAG}`: CI
  builds, scans and pushes it like an app (DEP-CI-03), and the server pulls it.
- **DEP-DB-04b** Data is in a named volume. On servers no port is published; people connect
  through the server (`docker exec`, or an SSH tunnel). Locally the port is bound to `127.0.0.1`
  (DEP-LOCAL-01).
- **DEP-DB-04d** A deploy with a new `IMAGE_TAG` recreates the database container, so it is
  unreachable for a few seconds. Apps reconnect by themselves: connection pools do this, and the
  readiness check (OBS-HEALTH) keeps traffic away until they have.

## DEP-DB-05 Upgrading the database

- **DEP-DB-05a** Minor versions (17.11 → 17.12) are a new pinned tag, released like any change.

Major versions are different for each database: see the option's page.

## DEP-DB-07 Enforced in CI

`guide check` fails when a database on a server doesn't use the project's own image, its folder lacks the Dockerfile or a
script, or it has no backup service (DEP-BAK-08).

*Checked with Postgres 17.11 and MongoDB 8.0.34, using these templates:*

- *The app role could write rows, and was refused when creating or dropping a table. The backup
  role could read a table with row-level security, and was refused when deleting.*
- *A password containing a quote and a space worked. New tables of the owner were usable by the app
  without extra grants.*
- *Mongo came up as a primary with logins on, and a transaction committed.*
- *The stock Postgres image had 70 fixable `HIGH` and `CRITICAL` findings; the template's has
  none. MongoDB's went from 95 to 3, all inside `mongosh`, which need an exception with an end date
  (SEC-DEP-05) until MongoDB updates it.*
- *Changing only `IMAGE_TAG` made Compose recreate the Postgres container (DEP-DB-04d).*
- *Not run: a major version upgrade, and Postgres 18.*
