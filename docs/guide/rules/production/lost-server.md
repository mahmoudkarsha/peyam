# The server is lost

Part of [Running in production](index.md).

## How it works

Servers end. The disk breaks, the provider closes the account, a bill isn't paid, or somebody breaks in. A project survives that when a server is only a place where it
runs, and never the only place where something **is**. Then a new server needs an hour or two. Otherwise the project may be over.

```mermaid
flowchart LR
  subgraph outside["Never only on the server"]
    code["Code"]
    settings["Settings and secrets"]
    backups["Backups, and<br/>their password"]
    images["Images"]
    access["Logins: DNS,<br/>provider, email"]
  end
  outside --> new["New server"]
  new --> data["Databases, files"] --> apps["Apps"] --> check["Check"] --> dns["DNS, last"]
```

DNS comes last because it is the door. As long as it leads nowhere, nobody writes into a database that is about to be replaced, and no client sees half an app.

## PROD-LOST-01 Five things are never only on the server

| What | Where it is instead | Rule |
|---|---|---|
| The code | In git, with a tag for each release | [REL-MAKE-03](../releases/making-a-release.md) |
| Production's settings and secrets | In the password manager, all of them | [DEP-SRV-05](../infrastructure/servers.md) |
| The backups, **and the password that opens them** | At another provider. The password is in the password manager | [DEP-BAK-02](../backups/index.md) |
| The images | In a registry on another server. If not, they are built again from the git tag | [DEP-REG](../../choices/registry/index.md) |
| The way in: the server's provider, the DNS, the email | In the password manager, with the recovery codes | — |

- **PROD-LOST-01a** The password manager itself opens without this server, and without the phone that is lost together with your bag.
- **PROD-LOST-01b** A mailbox on the same server is a trap: the provider sends the link for a new password to it.

## PROD-LOST-02 The way back is written down

- **PROD-LOST-02a** Every project with an app on a server MUST have `docs/runbooks/server-lost.md`. The tool creates it once, with the commands for the project's databases
  and its [deployment](../../choices/deployment/index.md).
- **PROD-LOST-02b** The order is always the same: a new server, the settings, **only** the databases, restore, the files, the apps, a check, and the DNS last.
- **PROD-LOST-02c** The new server gets the **same version** as the old one. An update on that day is a second problem.
- **PROD-LOST-02d** The old server is off before the new one is open. Two at once do every job twice.
- **PROD-LOST-02e** How a server is set up isn't part of the project. The runbook only says what the project needs from it.

## PROD-LOST-03 After a break-in, nothing comes from the old server

- **PROD-LOST-03a** No file, setting, image or newer data is copied from it. What looks harmless may be the way back in.
- **PROD-LOST-03b** Every secret that was on it is changed (SEC-SECRET-06), and the new server gets only the new ones. One exception: `BACKUP_ENCRYPTION_PASSWORD`. Backups open only
  with the password they were made with, so it is changed after the restore, together with the folder in the bucket (DEP-BAK-02f). The old one is kept until the old backups are gone.
- **PROD-LOST-03c** The backup is from before the break-in. When the server had a login that can push images, they are built again from the git tag.
- **PROD-LOST-03d** The old server is cut off and not deleted, because its disk shows what happened.
- **PROD-LOST-03e** Whoever was on the server had the backups' password and a key to the bucket. So everything in the backups counts as read, and the owner acts as in
  [SEC-PII-09](../security/personal-data.md). A new password protects only the new backups: the old copies can't be called back.

## PROD-LOST-04 It is practised

- **PROD-LOST-04a** Once before going live, on a temporary server, and then once a year. Whoever does it follows the page word for word, and corrects it.
- **PROD-LOST-04b** The practice has test addresses, test keys for emails and payments, and a key that can only read the backups. Otherwise real clients get real emails.
- **PROD-LOST-04c** The time it took is written down, in the runbook and as the RTO in `infra/README.md` (DEP-BAK-09). It is what you may promise your clients.
- **PROD-LOST-04d** The temporary server is deleted with its disk, because it had real data on it (DATA-SEED-05).

## PROD-LOST-05 Enforced in CI

`guide check` fails when a project with an app on a server has no `docs/runbooks/server-lost.md`, or when one of its parts is missing or empty. From `1.0.0` on, it also wants a
date in `last-reviewed`: the day of the last practice.

*Checked on 2026-12-25 on local Docker: a "server" with an app, Postgres and files on the disk made a backup into an S3 storage outside it, and was deleted with its volumes. The commands of the generated page brought it back in
64 seconds, with a few rows and files: the row, the file, and a new upload were there. The app was a small stand-in, the images came from a local registry, and `scripts/build.sh` and `scripts/push.sh` built them from the git
tag. The commands for Coolify did the same with Postgres, Valkey and files, in a Compose project that only had a name like a Coolify ID. A key that can only read was enough for the restore, and the empty new server
didn't touch the good backups. The practice found a mistake: restored files belonged to `root`, and nobody could upload any more. The backup container gives them back to the app now.*

*Not tried: a real server, a real Coolify, DNS and certificates, the password typed at a real terminal (it came through a pipe), a large database, SeaweedFS as the storage of the files, and the other databases. So 64 seconds
is no promise: your own practice gives the number.*

## Templates

| File | Becomes |
|---|---|
| [server-lost.md](../../../runbooks/server-lost.md) | `docs/runbooks/server-lost.md`, put together for the project's choices |
| [database-restore.md](../../../runbooks/redis-restore.md) | `docs/runbooks/<database>-restore.md`, one for each kind of database, put together in the same way |
