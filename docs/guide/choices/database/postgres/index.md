# PostgreSQL

Part of [Databases](../index.md), whose rules apply first. The option `postgres`, and the default.

## Running it

- **DEP-DB-04c** The health check goes over TCP (`pg_isready -h 127.0.0.1`). During the first start
  Postgres is already reachable on its socket while `init.sh` is still running, so a socket check
  would report "ready" too early.

## Upgrading

- **DEP-DB-05b** A Postgres **major** version can't read the old version's data folder. Take a backup
  (`backup --once`), start the new version on a **new, empty volume**, restore, check, and only then
  remove the old volume. `postgresql<N>-client` in `postgres-backup/Dockerfile` changes in the same
  release (DEP-BAK-04).
- **DEP-DB-05c** From Postgres 18 the official image keeps its data in a different folder: mount
  the volume at `/var/lib/postgresql`, not `/var/lib/postgresql/data`.

## Templates

| File | Copied to | Rules |
|---|---|---|
| [docker/postgres/](../../../../../infra/docker/postgres/Dockerfile) | `infra/docker/postgres/` | DEP-DB-02 |
