# Backups

**Always applies** to projects that keep data: a database or uploaded files.

A backup only counts if it can be restored.

## How it works

### What a backup protects against

| What happens | What saves you |
|---|---|
| Someone deletes the wrong rows, or a release damages data | A copy from **before** it happened: that's why old copies are kept |
| The disk or the whole server is lost | A copy **somewhere else** |
| Someone breaks in and deletes everything they can reach | A copy that the server's own key **can't delete** |

A database's replica, or a second disk, helps with none of the first and third: it repeats every
mistake at once.

### One small container per thing to back up

Next to each database runs a backup container. It has a clock (a cron), the dump tool, and a tool
to copy the result to one or more destinations.

```mermaid
flowchart LR
  pg[("postgres")] -->|pg_dump| pb["postgres-backup"]
  files[("files")] -->|copy new files| fb["files-backup"]
  pb --> local["local: a folder on the server"]
  pb -->|encrypted| s3["s3: a bucket at another provider"]
  fb --> local
  fb -->|encrypted| s3
  pb -. "logs, last success" .-> otel["OTel Collector → Grafana"]
  fb -.-> otel
```

Why a container, and not cron on the server or a task in a server's admin page:

- **It's in git**, with the rest of the project. A new project has backups from its first minute.
- **It runs the same everywhere**, so it can be tried locally.
- **It has its own logins**: a database user that can only read, and a bucket key the app never
  sees.

### A dump, step by step

1. The dump tool reads the whole database **as it was at one moment**, while the app keeps working.
2. The file is checked: can its table of contents be read?
3. It is copied to every destination. A failing destination doesn't stop the others.
4. Old copies are removed, only after the new one is safe.
5. Each destination gets a small `last-success` note, and the result goes to Grafana.

### The failure nobody sees

A backup that fails with an error is easy: the error is in the logs. The dangerous case is a backup
that **silently stops**: the container was removed, the clock never fired, the server is off. No
error is ever written.

So we don't alert on errors. We alert on **age**: the container reports every hour when each
destination last received a good backup, and Grafana fires when that is more than 26 hours ago.
Whatever the reason, the age keeps growing.

### Local and remote

The local copy makes the common case fast: undo a mistake from this morning. But it's on the same
disk as the database, so it dies with the server. The remote copy is the real backup. Production
therefore needs at least one remote destination. The container refuses to start without one, unless
somebody [switched it off](#dep-bak-11-the-copy-outside-has-a-switch) on purpose.

## DEP-BAK-01 What is backed up

| What | How |
|---|---|
| Every database, except a cache | `postgres-backup`, `mongo-backup`, `valkey-store-backup` |
| Uploaded files, for every `storage:` option | `files-backup` |
| Production environment variables (DEP-SRV-05) | By hand into the password manager, on every change. Without them restored data may be unreadable: encrypted fields (SEC-PII-03) and the backups themselves |

Caches, search indexes and telemetry are not backed up; they can be rebuilt.

## DEP-BAK-02 Daily, automatic, 3-2-1

- **DEP-BAK-02a** Backups run every day at night (UTC), by the backup containers, from the first
  deploy.
- **DEP-BAK-02b** **3-2-1:** 3 copies (the live data, local, remote), on 2 kinds of storage, 1 off
  the server. In production every backup container has `--to local` and at least one remote, at
  another provider than the server's. Whether a server uses it is a switch (DEP-BAK-11).
- **DEP-BAK-02c** Remote copies are encrypted before they leave the server, with
  `BACKUP_ENCRYPTION_PASSWORD`. That password is also in the password manager: without it the remote
  copies are worthless.
- **DEP-BAK-02d** The remote bucket keeps deleted and replaced versions for 30 days (versioning or
  object lock), and the container's key can't change that or delete old versions. A hacked server
  then can't destroy the backups.
- **DEP-BAK-02e** `BACKUP_DIR` and `BACKUP_S3_PATH` contain the project and the environment
  (`/srv/backups/shop/production`), so environments never overwrite each other.
- **DEP-BAK-02f** A new `BACKUP_ENCRYPTION_PASSWORD` always comes with a new folder (`BACKUP_S3_PATH`), because the container knows only one password. The old one stays in the
  password manager, with the name of its folder, until those backups are deleted.

## DEP-BAK-03 Destinations are arguments, secrets are not

```yaml
  postgres-backup:
    image: ${IMAGE_PREFIX}postgres-backup:${IMAGE_TAG}
    command: ["--schedule", "0 3 * * *", "--to", "local", "--to", "s3"]
    volumes: ["${BACKUP_DIR:?}:/backups"]
```

- **DEP-BAK-03a** The command says **when** and **where to**, by name. `local` is the folder
  mounted at `/backups`. Any other name is an [rclone](https://rclone.org/) remote, so S3, SFTP and
  many other services work without changing the image.
- **DEP-BAK-03b** Addresses and passwords come from the environment. Arguments are visible in git
  and in the process list. For a remote called `s3`:

  | Variable | Example |
  |---|---|
  | `RCLONE_CONFIG_S3_TYPE` | `s3` |
  | `RCLONE_CONFIG_S3_ENDPOINT` | `https://s3.provider.example` |
  | `RCLONE_CONFIG_S3_ACCESS_KEY_ID`, `…_SECRET_ACCESS_KEY` | Secrets (DEP-SRV-05) |
  | `BACKUP_S3_PATH` | `my-backups/shop/production` |
  | `REMOTE_BACKUP_OFF` | `false`, or `true` for no copy outside the server (DEP-BAK-11) |

- **DEP-BAK-03c** A second remote is a second name: add `--to second` and its
  `RCLONE_CONFIG_SECOND_*` and `BACKUP_SECOND_PATH`.
- **DEP-BAK-03d** A wrong setting stops the container at start with a log line naming the variable,
  not at 3 in the morning.

`guide update` writes the full services into the Compose files, one for each thing to save (DEP-LOCAL-09).

## DEP-BAK-04 The images

- **DEP-BAK-04a** Each kind of source has its own small image, with a `source.sh` that knows only that source. Everything the
  images have in common is in `backup/`:

  ```text
  infra/docker/
  ├── backup/                     # the same for every image
  │   ├── backup.sh               #   the command: its arguments, and what happens in which order
  │   ├── destinations.sh         #   the local folder, and encrypted remotes
  │   ├── disk.sh                 #   how full the disk is, and whether a backup still fits (PROD-DISK-02)
  │   ├── dumps.sh                #   for databases: how long files are kept, and which one is restored
  │   ├── schedule.sh             #   the clock
  │   └── telemetry.sh            #   logs, metrics and the heartbeat
  ├── postgres-backup/
  │   ├── Dockerfile
  │   └── source.sh               # how Postgres is dumped and loaded, and nothing else
  ├── mongo-backup/               # the same two files, as for every database
  └── files-backup/               # the same two files; it keeps a mirror (DEP-BAK-06)
  ```

  Their build context is `infra/docker`, so they can all copy `backup/`:
  `docker build -f infra/docker/postgres-backup/Dockerfile infra/docker`.
- **DEP-BAK-04f** A new kind of source gets a new image with its own `source.sh`. Nothing in `backup/` asks which kind it is. The
  first lines of `backup.sh` and `dumps.sh` say what a `source.sh` must define.
- **DEP-BAK-04b** `pg_dump` has the **same major version** as the server: an older `pg_dump` refuses
  to run. The two Dockerfiles change together.
- **DEP-BAK-04c** The clock is [supercronic](https://github.com/aptible/supercronic), a cron made for
  containers. The usual `cron` hides the output and drops the environment variables.
- **DEP-BAK-04e** Two databases of the same kind have two containers, each with its own `BACKUP_NAME`. It names their folder at
  every destination. Without it, they would mix their files, and each would delete the other's old ones.
- **DEP-BAK-04d** The container connects as `<db>_backup`, which can only read (DEP-DB-03).

## DEP-BAK-05 How long copies are kept

| Folder | Holds | Kept |
|---|---|---|
| `daily/` | One per run | The newest 7 |
| `weekly/` | The latest of each week | 4 |
| `monthly/` | The latest of each month | 12 |
| `manual/` | Taken by hand (DEP-BAK-07) | The newest 5, and none older than a year |

- **DEP-BAK-05a** Copies are counted, not dated: if backups stop working, the last good ones stay. Only `manual/` also has an age, because a project with few releases
  would keep five very old ones. They are deleted after a good daily backup, never without one.
- **DEP-BAK-05b** `KEEP_DAILY`, `KEEP_WEEKLY`, `KEEP_MONTHLY`, `KEEP_MANUAL` and `KEEP_MANUAL_DAYS` (365) change the numbers. A
  project that backs up more than once a day raises `KEEP_DAILY` with it.
- **DEP-BAK-05c** Erased personal data stays in backups until they expire, so these numbers are also
  the longest it survives (SEC-PII-05e): 12 months, plus the bucket's 30 days.

- **DEP-BAK-05d** A backup of a database (not Valkey or Redis, where queues are often empty) that is less than half as big as the last one is refused, and logged as an error. It
  almost always comes from an empty or a wrong database: the volume was lost, or the server is new. The good backups stay, and
  `BackupTooOld` fires the next day. When the data really shrank, take one by hand (`backup --once`): the next runs are
  compared with that one.

## DEP-BAK-06 Uploaded files

Copying every file every day would be slow and mostly repeat itself. `files-backup` keeps a
**mirror** instead:

- `current/` is the same as the live files. Each run copies only what is new.
- A file that was deleted or replaced moves to `changed/<time>/` and stays there for 30 days
  (`KEEP_CHANGED_DAYS`).

Rules:

- **DEP-BAK-06a** `BACKUP_SOURCE` is `disk` (the app's volume, mounted at `/data/files`) or the name of
  a remote. SeaweedFS is copied through its S3 API, never by copying its data folder, which may be
  half-written.
- **DEP-BAK-06b** With `storage: s3`, files are also copied to **another** provider. Versioning at the
  first one doesn't help when the account is closed or the key is stolen.
- **DEP-BAK-06c** An empty source is treated as a failure when the mirror has files: it almost
  always means the volume wasn't mounted.
- **DEP-BAK-06d** Files are compared by name and size only, which is safe because keys are never
  reused (DEP-FILE-02c).
- **DEP-BAK-06e** The bucket with public files isn't copied. It holds only copies of private files, which are published again after a restore (DEP-FILE-15e).

## DEP-BAK-07 A backup before risky releases

Before deploying a release that contains migrations, take one by hand, in a terminal of the
backup container:

```sh
backup --once --to local --to s3
```

It goes to `manual/`, so the daily runs don't push it out. To go back to it, restore it **by its name** (DEP-BAK-10g).

## DEP-BAK-08 It is watched, and required

- **DEP-BAK-08a** The containers send logs and two metrics to the Collector (OBS-RES-01 variables):
  `backup.last_success.timestamp` and `backup.last_success.size`, per destination.
- **DEP-BAK-08b** The `BackupTooOld` alert fires after 26 hours without a good backup
  ([OBS-ALERT-01](../../choices/observability/telemetry/alerts.md)), which links to *The backup is too old* in
  `docs/runbooks/production-down.md`.
- **DEP-BAK-08d** With `observability: basic` there is no Grafana. A heartbeat takes its place: after a run in which
  every destination got its backup, the container calls `BACKUP_PING_URL`, and an outside service warns when the call
  doesn't come (basic).
- **DEP-BAK-08c** `guide check` fails when a database on a server has no
  `<database>-backup` service, `storage:` isn't `none` and there is no `files-backup`, or a backup
  service has only `--to local`.

- **DEP-BAK-08e** One of the containers also tells how full the disk is. From 90% on, only the remote copy is written, and a dump that wouldn't fit isn't
  started ([The disk fills up](../production/full-disk.md), PROD-DISK-02 and 03).

## DEP-BAK-09 RPO and RTO are written down

`infra/README.md` → `## Backups and restore` states:

- **RPO** (recovery point objective): how much data can be lost. Daily backups mean up to 24 hours.
- **RTO** (recovery time objective): how long a restore takes.

A project that can't lose 24 hours of data runs the dump more often (`"0 */6 * * *"`), or uses
continuous Postgres backup (point-in-time recovery), decided in an ADR.

## DEP-BAK-10 Restoring

- **DEP-BAK-10a** The backup image also restores, so the tool is always there. In its terminal:

  ```sh
  backup list --from s3
  backup restore latest --from s3 --confirm shop
  backup restore monthly/postgres-2026-11.dump --from s3 --confirm shop
  ```

- **DEP-BAK-10b** A restore **replaces the data**. That's why it needs `--confirm` with the database's
  name, and asks for the administrator's password, which the container doesn't have.
- **DEP-BAK-10g** `latest` is the newest daily backup. When there is a newer one by hand, `latest` is refused and both names are
  shown, because only you know whether it was made before the damage or after it.
- **DEP-BAK-10h** On a **new server**, start only the database and its backup container, restore, and then start the rest. A
  destination that already has backups isn't written to at the first start, and DEP-BAK-05d protects it at night. It
  can't protect a database that was nearly empty anyway.
- **DEP-BAK-10c** Stop the apps first; Postgres refuses to replace a database in use. Then start them
  again, `migrate` included, so newer migrations run.
- **DEP-BAK-10d** What each kind does:

  | Kind | Restore |
  |---|---|
  | Postgres | Drops the database and creates it again from the backup. Logins and passwords stay as they are now |
  | TimescaleDB | As Postgres. It needs the version of the extension that made the backup (DATA-TIME-05b) |
  | MongoDB | Replaces every collection in the backup. Logins are part of a Mongo backup, so passwords go back to what they were that day; set changed ones again. Collections created after the backup stay |
  | ArcadeDB | Tries the backup under another name, then deletes the database and puts the backup in its place. Logins stay as they are now |
  | Memgraph | Becomes what the database loads on its next start, so the database must be stopped. `--confirm` takes the value of `MEMGRAPH_HOST` |
  | Valkey, Redis | Replaces everything, while the server keeps running. `--confirm` takes the value of `MEMORY_HOST`. Logins stay as they are now. Waiting jobs run again (DATA-MEM-07b) |
  | Files | Copies back `latest` (`current/`) or one `changed/<time>`; it deletes nothing. On a disk, all files then belong to the app's user (`FILES_OWNER`), or nobody could upload a new one. `--confirm` takes the value of `BACKUP_SOURCE` |

- **DEP-BAK-10e** Every kind of database has a restore runbook, `docs/runbooks/<database>-restore.md`
  (DOC-RUN-02). `guide` writes it once, with the project's own commands ([template](../../../runbooks/redis-restore.md)). Its first step saves the list of erased people, and its last step erases them again
  ([SEC-PII-05g](../security/personal-data.md)), because a restore brings them back.
- **DEP-BAK-10f** Every quarter, the latest **remote** backup is restored into a scratch environment, with a key that can only
  read the bucket and without a `--schedule`,
  and the app is checked against it. The date of the last successful test is the runbook's
  `last-reviewed`.

*Checked with these templates, Postgres 17.11, MongoDB 8.0.34 and SeaweedFS as the remote:*

- *All three containers took a backup on their first start and sent it to both destinations; a
  one-minute schedule fired on time.*
- *Postgres: after damaging a row and adding a table, the restore brought the row back and removed
  the table. Owner, grants and logins still worked.*
- *Mongo: a backup taken while the app was writing restored correctly, with 150,000 documents.*
- *Files: a replaced file came back from `changed/`. An empty source was refused. The remote copies
  were encrypted.*
- *Postgres, a new server with an empty database and old remote backups: the first start and the nightly run left the remote ones
  alone, and `restore latest` brought the data back. A newer backup by hand made `latest` stop and show both names.*
- *With the remote down, the local copy still succeeded and the failure was logged. A wrong password,
  a bad schedule, a missing setting and local-only in production were each refused with a clear
  message.*
- *Valkey 9.2.2 and Redis 8.12.2, with the same script: the backup was taken while in use. The restore brought deleted jobs back,
  removed a newer key, and survived a restart. A wrong password changed nothing.*
- *The Postgres, Mongo and files images had no fixable `HIGH` or `CRITICAL` findings.*
- *The restore runbook that `guide` writes, for Postgres with Compose (2026-12-25), in a full local stack and so with `--from local`: all users were deleted, and were back after the last step. Not followed:
  the one for Coolify, and those of the other databases.*
- *Not run: a real provider, object lock, SFTP, and restores of large databases.*

## DEP-BAK-11 The copy outside has a switch

Every project has the copy outside the server built in, but a server doesn't always have a bucket yet: a first try on staging, or a demo. So each server says whether it
uses it, and nothing in the project changes:

| `REMOTE_BACKUP_OFF` | What happens |
|---|---|
| `false` | Every backup is also copied to the bucket. When one of its settings is missing, the container stops and names it |
| `true` | Only the local copy. The settings of the bucket may be missing, or stay there for later |
| Nothing | Compose doesn't start, and Coolify marks it as required |

- **DEP-BAK-11a** There is no default on a server. Forgetting the bucket would otherwise look the same as not wanting it, until the day the server is lost.
- **DEP-BAK-11b** The local copy has no switch. It costs nothing, and it is what undoes a mistake.
- **DEP-BAK-11c** While it is off, every run writes the warning `no copy outside this server` into its log.
- **DEP-BAK-11d** In production it SHOULD be `false`. With `true`, `docs/go-live.md` says who decided that and until when.
- **DEP-BAK-11e** On a developer's computer it is `true` unless `.env` says something else. Use a folder of your own in the bucket to try it (DEP-BAK-02e).
- **DEP-BAK-11f** `list` and `restore --from s3` work with both, so the backups from before stay usable.
- **DEP-BAK-11g** When it is switched off after it was on, `BackupTooOld` fires for that destination, because its last backup gets older. Silence it in Grafana for `backup.destination`.

## Templates

| File | Copied to | Rules |
|---|---|---|
| [docker/backup/](../../../../infra/docker/backup/backup.sh), shared by all of them | `infra/docker/backup/` | DEP-BAK-04 |
| [docker/postgres-backup/](../../../../infra/docker/postgres-backup/Dockerfile), docker/mongo-backup/, [docker/files-backup/](../../../../infra/docker/files-backup/Dockerfile) | `infra/docker/<name>-backup/` | DEP-BAK-04 |
