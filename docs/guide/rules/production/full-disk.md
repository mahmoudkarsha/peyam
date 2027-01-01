# The disk fills up

Part of [Running in production](index.md).

## How it works

A full disk is one of the most common reasons for a server that stops, and one of the easiest to prevent. It fills slowly, for months, and nobody looks. Then, from one minute
to the next, nothing can be saved: Postgres stops, and every app with it. All containers of a server share one disk, so it doesn't matter who filled it.

Three things together keep that from happening:

```mermaid
flowchart LR
  grow["What grows<br/>has a limit"] --> look["A backup container<br/>looks once an hour"]
  look -->|"80%"| week["Message:<br/>clean up this week"]
  look -->|"90%"| now["Message: clean up now.<br/>No more local backups"]
  now --> last["The last space stays<br/>for the database"]
```

- **Everything that grows has a limit**: a size, a number of copies or a number of days. That is most of the work, and it is done once.
- **Somebody hears of it in time.** At 80% there are usually weeks left.
- **The last space is for the database.** A local backup is worth a lot, but not a stopped database.

Why does a backup container look, and not a new one? It is already there in every project that keeps data, it can already send messages, and its folder is on the server's disk.

## PROD-DISK-01 Everything that grows has a limit

| What grows | What stops it | Rule |
|---|---|---|
| Logs of the containers | 100 MB per container, then the oldest lines go | [DEP-SRV-08](../infrastructure/servers.md) |
| Local backups | A fixed number of copies | [DEP-BAK-05](../backups/index.md) |
| Deleted and replaced files in the backup | 30 days | [DEP-BAK-06](../backups/index.md) |
| Metrics, traces and logs, with `observability: in-project` | 7 to 30 days | [OBS-INFRA-04](../../choices/observability/telemetry/stack.md) |
| Uploaded files | A largest size per file, a limit per user or organization, and a daily clean-up of what was never finished | [DEP-FILE-12, DEP-FILE-13](../../choices/storage/uploads.md) |
| Messages in Kafka | 7 days, failed ones 30 days | ASYNC-KAFKA |
| Rows that nobody needs any more | A number of days for each table | PROD-DISK-04 |
| Images of old versions **on the server** | Nothing does it by itself: a step after a deploy | PROD-DISK-05b |
| Images in our own registry | `guide registry clean <project> --days 30` | [DEP-REG-03](../../choices/registry/index.md) |

- **PROD-DISK-01a** Something new that grows, such as a volume, an export folder or a table of events, gets its limit in the same change that adds it.
- **PROD-DISK-01b** Apps keep no files in their container. What a user should get is in the [storage](../../choices/storage/index.md), and a temporary file is deleted by the code that made it, also after
  an error.

What stays is the real data: customers, orders, their files. It may grow. That is what the warnings are for.

## PROD-DISK-02 Somebody hears of it in time

One backup container of each server measures the disk that holds `BACKUP_DIR`, at its start and then once an hour. Normally that is the server's only disk, with the databases on it.

| Full | It means | What happens |
|---|---|---|
| 80% | Clean up this week | A message. Everything goes on |
| 90% | Clean up now | A second message, and PROD-DISK-03 |

- **PROD-DISK-02a** `guide update` gives `DISK_WATCH: "yes"` to one backup container in each server's Compose file. The others would only say the same again.
- **PROD-DISK-02b** With [telemetry](../../choices/observability/telemetry/alerts.md), it sends the metric `disk.used.percent`, and Grafana sends the alerts `DiskFilling` and `DiskAlmostFull`. The two limits are sent too
  (`disk.warn.percent`, `disk.urgent.percent`), so the alerts always use the same numbers as the container.
- **PROD-DISK-02c** With `basic`, it calls `DISK_PING_URL`, but **only while the disk is below 80%**. When the call stops coming, the outside service sends the message. So you
  also hear about it when the container itself is gone. One such heartbeat per server is enough. The second message comes from the heartbeats of the backups: from 90% on they stop too,
  because the local copy is missing.
- **PROD-DISK-02d** The limits are `DISK_WARN_PERCENT` (80) and `DISK_URGENT_PERCENT` (90), set on the server. On a very large disk, 90% may be too careful.
- **PROD-DISK-02e** When `BACKUP_DIR` is on a disk of its own, this one is measured, and nobody looks at the disk with the databases. Then whoever runs the server has to watch that one.
- **PROD-DISK-02f** A project without a database and without uploaded files has no backup container, so it doesn't look at the disk. It keeps nothing that grows but logs, which have a limit,
  and the images of its deploys (PROD-DISK-05b). The disk is watched by the other projects on that server, or by whoever runs it.

`guide check` fails when a project with `basic` has backup containers on a server and none of them has `DISK_PING_URL`.

## PROD-DISK-03 The last space is for the database

- **PROD-DISK-03a** From 90% on, backups are written only to the remote destination. The local copy is left out, logged as an error, and starts again by itself when there is space.
- **PROD-DISK-03b** A dump is first written next to the database, on the same disk. It isn't started without free space for twice the size of the last one. The very first backup has nothing to
  compare with.
- **PROD-DISK-03c** The local copy is also left out when it doesn't fit, although the disk is below 90%. That happens on small disks, and on the first run with many files.
- **PROD-DISK-03d** In all three cases the log line says how much is needed and how much is free. The run counts as failed, so `BackupTooOld` or the missing heartbeat reminds you.

## PROD-DISK-04 Rows have an end date

Some tables grow with every request, and nobody ever reads their old rows. They are small at first, and after two years they are most of the database, and of every backup.

| Rows | Stay | Who deletes them |
|---|---|---|
| Jobs that are done | 7 days | The library (ASYNC-DB-04) |
| Messages that were sent (`outbox`) | 7 days | A daily job (ASYNC-MSG-03c) |
| IDs of messages that were handled (`inbox`) | 30 days | A daily job (ASYNC-MSG-04d) |
| Sessions, and links or codes to log in or to reset a password | 1 day after they expired | The daily purge command (SEC-PII-04b) |
| Rejected and unfinished uploads | 30 days, 24 hours | `clean-up-files` (DEP-FILE-12) |
| Jobs and messages that failed for good | Until somebody has looked | A person |
| Personal data, and the log of who did what | As `docs/personal-data.md` says (SEC-PII-04a) | The daily purge command |

- **PROD-DISK-04a** Whoever adds a table that grows by itself adds its line, with the number of days, to the README of the feature, and the deletion to the daily job.
- **PROD-DISK-04b** Rows are deleted in parts of at most 5,000, each in its own transaction. One `DELETE` of millions of rows blocks others, and needs space itself.
- **PROD-DISK-04c** The library's own clean-up isn't enough for sessions: many delete an expired one only when its user comes back.

```sql
delete from sessions where id in (
  select id from sessions where expires_at < now() - interval '1 day' limit 5000
);
```

**Deleting rows doesn't make the disk emptier.** Postgres and MongoDB keep the space, and use it for new rows. So this keeps a database from growing; it doesn't rescue a full disk.

## PROD-DISK-05 Cleaning up, in this order

From the harmless to the harmful, and only until the disk is below 80% again. An agent may do the first step alone. Every other one deletes something, so the agent shows what would go and waits
for a yes.

**1. Look what is large**

```bash
df -h /                                   # the disk
docker system df -v                       # images, containers and volumes, with their sizes
du -sh /srv/backups/*/* | sort -h         # the folders that BACKUP_DIR points into
```

**2. Images of old versions of this project**

```bash
docker image ls 'registry.example.com/shop/*'             # IMAGE_PREFIX, then a star
docker image rm registry.example.com/shop/api:1.2.0       # one version, by its name
```

**3. Local backups by hand** (`manual/`) from releases that are long done, and then old ones in `monthly/`. First check that the same names are at the remote destination: `backup list --from s3`.

**4. Telemetry**: fewer days in the settings of Loki, Tempo and Prometheus, then deploy.

**5. Uploaded files and rows**: start the daily clean-up commands by hand, and see whether they had stopped working.

**6. A larger disk.** When the rest is real data, this is the answer, and not a defeat.

- **PROD-DISK-05a** Every step is for **this project** only. Other projects may be on the server, and this guide says nothing about them or about the server itself.
- **PROD-DISK-05b** After a deploy, the version that runs and the one before stay on the server, for a [rollback](../releases/rollback.md). Older ones may go. Docker refuses to delete the last name of an image
  that a container uses, also a stopped one, as long as nobody adds `--force`.
- **PROD-DISK-05c** `docker image prune -a` is **not** a step here. It deletes the unused images of **all** projects on the server: also those of a project that is stopped for an hour, and the previous
  version that a rollback needs. Whoever runs the server decides that. Coolify has its own clean-up for it, in the settings of the server.
- **PROD-DISK-05d** Afterwards, look at the reason. What grew without a limit gets one (PROD-DISK-01a).

When the disk is already full and the database has stopped, start with the runbook `docs/runbooks/production-down.md` ([Production is down](production-down.md)): first step 2, then start the database.

## PROD-DISK-06 What nobody ever does

- **PROD-DISK-06a** Delete a file in the folder of a database. Not the old ones in `pg_wal` either, although they look like logs: without them, Postgres doesn't start again.
- **PROD-DISK-06b** Clean up Docker **volumes** (`docker volume prune --all`, `docker volume rm`, `docker compose down -v`). A volume counts as unused when its container is gone, and that is exactly the case after a failed
  deploy. The database would be deleted with all its data.
- **PROD-DISK-06c** Run `VACUUM FULL` on a nearly full disk. It writes the whole table a second time before it deletes the first.
- **PROD-DISK-06d** Delete the only copy of a backup, or the newest one.
- **PROD-DISK-06e** An agent deletes nothing on a server without a yes for exactly that.

*Checked on 2026-12-25 with the backup images and Postgres 17.11, on a disk of 20 MB: at 82% the warning, a backup to both places, and no call to the disk's heartbeat. At 94% the urgent message, only the remote copy, and
no call for the backup either. After cleaning up, all of it came back by itself. Without space for the dump, it wasn't started; without space for the local copy, only the remote one was written, also for
uploaded files. A restore from the remote copy worked. The metric went through the Collector to Prometheus, and both alerts fired in Grafana 13.4.*

*Not run: a real server with a full disk, a real heartbeat service, the backup images of TimescaleDB, Valkey, Redis, ArcadeDB and Memgraph with these scripts, and the cleaning steps, except listing images and that Docker refuses one in use.*
