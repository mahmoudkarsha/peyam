---
last-reviewed: 2027-01-01
---

# Secrets: change one

A secret of Talk leaked, expires, or must change because somebody left ([SEC-SECRET-06 and 07](../guide/rules/security/secrets.md)).

## Trigger

- A secret reached git, a log, a chat, a stolen computer or anywhere else it shouldn't be.
- Somebody broke into the server ([server-lost.md](server-lost.md#somebody-broke-in)).
- A token or a key is about to expire, or somebody who knew it left.

## Impact

It depends on the secret, and each one below says it. Most need a redeploy, so for some seconds nobody gets an answer. A leaked secret is SEV1 when it
opens data ([PROD-DOWN-02](../guide/rules/production/production-down.md)): change it now. Otherwise do it when few people work.

**Are you an AI agent?** Prepare the commands and read the answers. A person makes, types and stores every value.

## Diagnosis

1. Which secret is it? Find it here. More than one? Do them one at a time, and check each before the next.

| Secret                                                                                                       | What it is for                                                                                         | Who reads it                          | Where to change it                        | Expires |
| ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ | ------------------------------------- | ----------------------------------------- | ------- |
| [`POSTGRES_PASSWORD`](#database-passwords)                                                                   | The administrator of Postgres, for restores                                                            | A person                              | Postgres, then the server's variables     | No      |
| [`DB_OWNER_PASSWORD`](#database-passwords)                                                                   | Changes the tables                                                                                     | `migrate`                             | Postgres, then the server's variables     | No      |
| [`DB_APP_PASSWORD`](#database-passwords)                                                                     | Reads and writes the data                                                                              | `api`, `api-realtime`, `api-worker`   | Postgres, then the server's variables     | No      |
| [`DB_BACKUP_PASSWORD`](#database-passwords)                                                                  | Reads everything, for the backup                                                                       | `postgres-backup`                     | Postgres, then the server's variables     | No      |
| [`MEMORY_API_PASSWORD`](#redis-passwords)                                                                    | The apps' login to both Redis                                                                          | The three API containers              | The server's variables                    | No      |
| [`MEMORY_ADMIN_PASSWORD`](#redis-passwords)                                                                  | A person's login to both Redis, for restores                                                           | A person                              | The server's variables                    | No      |
| [`MEMORY_BACKUP_PASSWORD`](#redis-passwords)                                                                 | Copies the store, for the backup                                                                       | `redis-store-backup`                  | The server's variables                    | No      |
| [`S3_ACCESS_KEY`, `S3_SECRET_KEY`](#s3_access_key-and-s3_secret_key)                                         | The files                                                                                              | The apps, `seaweedfs`, `files-backup` | The server's variables                    | No      |
| [`LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`](#livekit_api_key-and-livekit_api_secret)                           | Lets people into a call, makes and ends rooms, starts recordings, and signs what LiveKit tells the API | The apps, `livekit`, `egress`         | The server's variables                    | No      |
| [`TURN_SECRET`](#turn_secret)                                                                                | Makes the logins to the relay                                                                          | The apps, `coturn`                    | The server's variables                    | No      |
| [`RECORDING_S3_ACCESS_KEY`, `RECORDING_S3_SECRET_KEY`](#recording_s3_access_key-and-recording_s3_secret_key) | Stores recordings. It can't read them                                                                  | `egress`, `seaweedfs`                 | The server's variables                    | No      |
| [`LIVEKIT_REDIS_PASSWORD`](#livekit_redis_password)                                                          | LiveKit and Egress talk through it                                                                     | `livekit`, `egress`, `livekit-redis`  | The server's variables                    | No      |
| [`BETTER_AUTH_SECRET`, `BETTER_AUTH_SECRETS`](#better_auth_secret)                                           | Signs logins, and locks the second factors                                                             | The apps                              | The server's variables                    | No      |
| [`SECURITY_EVENTS_KEY`](#security_events_key)                                                                | Makes accounts in the log unreadable                                                                   | The apps                              | The server's variables                    | No      |
| [`PII_KEYS`, `PII_KEY_CURRENT`](#pii_keys-and-pii_key_current)                                               | Encrypts secrets that are stored in the database                                                       | The apps                              | The server's variables                    | No      |
| [`BACKUP_ENCRYPTION_PASSWORD`](#backup_encryption_password)                                                  | Opens the backups in the bucket                                                                        | The three backups                     | The server's variables                    | No      |
| [`BACKUP_S3_ACCESS_KEY`, `BACKUP_S3_SECRET_KEY`](#backup_s3_access_key-and-backup_s3_secret_key)             | Writes into the backup bucket                                                                          | The three backups                     | The bucket's provider                     | Fill in |
| [The password of the mail server](#the-password-of-the-mail-server)                                          | Sends emails                                                                                           | The apps                              | The provider, then the operations console | Fill in |
| [`OTEL_EXPORTER_OTLP_HEADERS`](#otel_exporter_otlp_headers)                                                  | Sends logs and metrics                                                                                 | Every app and backup                  | The observability stack                   | Fill in |
| [`REGISTRY_TOKEN`](#registry_token)                                                                          | Pushes and pulls images                                                                                | Jenkins, the server, your computer    | The registry                              | Fill in |
| [`COOLIFY_TOKEN`](#coolify_token)                                                                            | `guide coolify`                                                                                        | Your computer (`.env.coolify`)        | Coolify                                   | Fill in |

`DATABASE_URL` and the `MEMORY_…_URL`s are put together from the passwords above by the Compose file.

2. Did it leak? Then look for use since that day in the logs of the provider or of the app, and save them before a redeploy.

## Mitigation

### How to change a value on the server

Every step "set it" below means this:

1. Make the new value on your computer, and save it in the password manager **first**. Keep the old one there until the check passed.
   Passwords and tokens: `openssl rand -hex 32`. Hex only, because some of them are part of an address.
2. In Coolify, open the app's **Environment Variables**, and put the new value in. Don't change `IMAGE_TAG`.
3. Start it. A restart of one container keeps the old value, so it has to be this:

   ```bash
   guide coolify redeploy newstarters-talk/production/newstarters-talk
   ```

4. `guide coolify newstarters-talk/production/newstarters-talk` says `running, healthy`. Then do the check of your secret.

The commands with `docker` run on the server. Paste this there first, with the _Coolify ID_ that `guide coolify newstarters-talk/production/newstarters-talk` shows:

```bash
app=paste-the-coolify-id-here
in_app() { docker ps -aq --filter "label=com.docker.compose.project=$app" --filter "label=com.docker.compose.service=$1"; }
```

### Database passwords

Postgres reads these variables only on its very first start. So the password is changed **in Postgres**, and then in the variables. One login at a
time: `postgres` (`POSTGRES_PASSWORD`), `peyam_owner`, `peyam_app` or `peyam_backup`.

1. Make the new value, and save it.
2. Change it in Postgres. It asks twice, and the value appears neither on the screen nor in the history:

   ```bash
   docker exec -it $(in_app postgres) psql -U postgres -d peyam -c '\password peyam_app'
   ```

3. Set the same value in the variables and redeploy, **at once**: until then, whoever opens a new connection with the old one is refused.

It worked when this logs in with the new password (`-h postgres`, because from `127.0.0.1` Postgres asks for none):

```bash
docker exec -it $(in_app postgres) psql -h postgres -U peyam_app -d peyam -W -c "select 1"
```

Then also: `peyam_app`: you can log in to the web app. `peyam_backup`: `docker exec $(in_app postgres-backup) backup --once --to local` says
`backup finished`. `peyam_owner`: after the redeploy the apps started, which they only do when `migrate` could log in.
The apps don't start? Then the two values differ: repeat step 2 with the value that is in the variables.

After a leak of `peyam_app` or `postgres`, somebody may have read or changed data: [somebody broke in](server-lost.md#somebody-broke-in).

### Redis passwords

1. Set it. The redeploy starts both Redis services and everything that logs in to them, so they change together. The jobs stay. The cache
   starts empty.

It worked when:

- `MEMORY_API_PASSWORD`: the apps are healthy, and an email arrives.
- `MEMORY_ADMIN_PASSWORD`: `docker exec -it $(in_app redis-store) redis-cli --user admin --askpass ping` says `PONG`.
- `MEMORY_BACKUP_PASSWORD`: `docker exec $(in_app redis-store-backup) backup --once --to local` says `backup finished`.

### `S3_ACCESS_KEY` and `S3_SECRET_KEY`

1. Set both. `seaweedfs` writes its list of who may do what from them when it starts.

Links to files that were made before stop working: people load the page again. An upload that runs at that moment fails.

It worked when you open an old file and upload a new one, and `docker exec $(in_app files-backup) backup --once --to local` says
`backup finished`.

### `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET`

Whoever has them can listen to every call that goes through the media server, and record it. So after a leak: now.

1. Set both. A new key is any name, such as `talk-2`. The secret has at least 32 characters.

**The redeploy ends every group call and every recording that runs.** Calls between two people go on.

It worked when a call with three people connects, and it stops being shown as running after everybody left: then the signature of LiveKit's events is
right too. With recording, record a call of your own.

### `TURN_SECRET`

With it, somebody can use the relay for their own traffic. They can't listen to a call with it.

1. Set it, at least 32 characters.

Calls that go through the relay at that moment end. A login that an app got before is refused: it asks for a new one with the next call.

It worked when a call between two people connects whose networks block the direct way, such as two phones without Wi-Fi.

### `RECORDING_S3_ACCESS_KEY` and `RECORDING_S3_SECRET_KEY`

1. Set both. `seaweedfs` writes its list of who may do what from them when it starts, and `egress` starts with the new ones.

Do it while nothing is recorded: a recording that runs is lost. Old recordings stay, and people play them as before: that uses the other key.

It worked when you record a call of your own and it can be played.

### `LIVEKIT_REDIS_PASSWORD`

1. Set it. All three start again.

Do it while nothing is recorded. It worked when `livekit`, `egress` and `livekit-redis` are healthy, and a recording starts.

### `BETTER_AUTH_SECRET`

The first value stays where it is. New ones go into a list beside it, `BETTER_AUTH_SECRETS`, the newest first. The first of the list signs, and
all of them still open what they locked. So a second factor keeps working.

| What stops working                      | For whom                |
| --------------------------------------- | ----------------------- |
| Logins in a browser                     | Everybody logs in again |
| Links in emails that confirm an address | They ask for a new one  |

1. Make a value with at least 32 characters and without a comma: `openssl rand -hex 32`.
2. Set `BETTER_AUTH_SECRETS` to `1:<new>`. Is there a list already? Put the new one first, with the next number: `2:<newest>,1:<new>`. Leave
   `BETTER_AUTH_SECRET` and the older ones as they are, and redeploy.
3. Did it leak? Then end every login. A program can still use one by sending its token, so the new secret alone doesn't end them:

   ```bash
   docker exec -i $(in_app postgres) psql -U postgres -d peyam -v ON_ERROR_STOP=1 -c "delete from sessions"
   ```

It worked when you log in to the web app and the operations console, with your second factor.

**Did the database leak too, or a backup of it?** Then somebody can work out the codes of every second factor. Remove them as well:

1. See who has one, so you can tell them. Don't save the list:

   ```bash
   docker exec -it $(in_app postgres) psql -U postgres -d peyam -c "select email, role from users where two_factor_enabled"
   ```

2. Remove them:

   ```bash
   docker exec -i $(in_app postgres) psql -U postgres -d peyam --single-transaction -v ON_ERROR_STOP=1 <<'SQL'
   delete from two_factors;
   update users set two_factor_enabled = false;
   delete from sessions;
   SQL
   ```

3. Log in as a super admin, and set up the second factor again **at once**. Until then the password alone opens the operations console. Did a
   password possibly leak too? Then use "Forgot password" first.
4. Tell the people from step 1 to set it up again.

### `SECURITY_EVENTS_KEY`

1. Set it, at least 32 characters.

Nothing stops working. Lines about failed logins written from now on can't be matched to older ones for the same account.

It worked when the apps are healthy, and a wrong password leaves a line `security.login_failed` in the log of `api`.

### `PII_KEYS` and `PII_KEY_CURRENT`

They encrypt what is stored in the database: the password of the mail server.
`PII_KEYS` lists keys by number, `1:<key>,2:<key>`. `PII_KEY_CURRENT` says which one writes. All listed keys can read. So a new key is added
first, used second, and the old one goes last. Nothing stops working, when you keep this order.

1. Make a key: `openssl rand -base64 32`. Its number is one higher than the highest one that was ever used. Never use a number again.
2. **Add** it: `PII_KEYS` becomes `1:<old>,2:<new>`. `PII_KEY_CURRENT` stays `1`. Redeploy, and wait until all are healthy. Now every
   container can read the new key.
3. Set `PII_KEY_CURRENT` to `2`, and redeploy.
4. Write the stored values again with the new key. It may run while people work, and may be run again:

   ```bash
   docker exec $(in_app api-worker) node dist/scripts/reencrypt.js
   ```

   It worked when the last line says `the older keys aren't needed any more`. Does it say `some values still need an older key`? Run it once
   more. A line with `unreadable` names rows that no listed key opens: **keep the old key**, and find out why.

5. Only then take the old key out of `PII_KEYS`, and redeploy.

**Keep the old key in the password manager** for at least 13 months: older backups of the database can only be read with it. After restoring
one, add the old key to `PII_KEYS` again and do step 4.

After a leak, whoever has the old key and an old copy of the database can still read what was in it. So the password of the mail server is
changed too.

### `BACKUP_ENCRYPTION_PASSWORD`

The backups in the bucket open only with the password that wrote them. Nothing converts old ones, so a new password needs a **new folder**. One
folder with two passwords would break the copy of the files. The copies in `BACKUP_DIR` on the server are not encrypted, and not affected.

1. In the password manager, keep the old password, written together with its folder (`BACKUP_S3_PATH`).
2. Set a new `BACKUP_ENCRYPTION_PASSWORD` **and** a new `BACKUP_S3_PATH`, such as the old one with `-2` at the end. Each backup sees an empty
   folder and takes one at once. The files are all copied again, which can take long.
3. Check all three:

   ```bash
   docker exec $(in_app postgres-backup) backup list --from s3
   docker exec $(in_app redis-store-backup) backup list --from s3
   docker exec $(in_app files-backup) backup list --from s3
   ```

4. Restore the new database backup once on your computer or on staging ([postgres-restore.md](postgres-restore.md)). It is not done before that.

To look into the old folder later:

```bash
docker exec -it -e BACKUP_S3_PATH=paste-the-old-folder $(in_app postgres-backup) sh
read -rs BACKUP_ENCRYPTION_PASSWORD && export BACKUP_ENCRYPTION_PASSWORD   # type the old password
backup list --from s3
```

The old folder is the history of the past months. Keep it until the new one is old enough. **After a leak**, delete it as soon as step 4 worked,
on the website of the bucket's provider.

### `BACKUP_S3_ACCESS_KEY` and `BACKUP_S3_SECRET_KEY`

1. At the bucket's provider, make a second key with the **same rights** as the old one: it can't delete files for good
   ([DEP-BAK-02d](../guide/rules/backups/index.md)).
2. Set both.
3. Check: `docker exec $(in_app postgres-backup) backup --once --to s3` says `backup finished`.
4. Delete the old key at the provider.

### The password of the mail server

It is only in the operations console, on the page Mail server. No redeploy is needed.

1. Make a new password or key at the email provider. Keep the old one if the provider allows two.
2. Enter the new password, send a test email, and save. That needs your password and a code of your second factor. Emails that are waiting are sent
   with the new one.
3. Check: "Forgot password" with your own account brings an email.
4. Delete the old one at the provider.

### `OTEL_EXPORTER_OTLP_HEADERS`

It holds the token of the observability stack, as `Authorization=Bearer%20<token>` ([OBS-INFRA-03](../guide/choices/observability/external.md)).

1. Add a new token in the stack.
2. Set it. Also staging, if it has the same one, which it shouldn't.
3. Check: new log lines of `api` and of `postgres-backup` (after `backup --once --to local`) arrive in Grafana.
4. Remove the old token in the stack.

### `REGISTRY_TOKEN`

1. Make a new password or token in the registry.
2. Change it in Jenkins (the credential `registry`), in Coolify or on the server where it logs in to the registry, in `.env.registry` and in the
   password manager.
3. Check: `scripts/registry-login.sh` logs in, and `docker pull` of a released image works on the server.
4. Delete the old one.

### `COOLIFY_TOKEN`

1. In Coolify, under **Keys & Tokens > API tokens**, make a new token with the same permissions.
2. Put it into `.env.coolify`.
3. Check: `guide coolify newstarters-talk/production` shows the apps.
4. Delete the old token. After a leak of one with `read:sensitive`, **every** secret on this page counts as leaked
   ([DEP-COOLIFY-04a](../guide/choices/deployment/coolify.md)).

The token of GlitchTip for uploading source maps, if you use one, is in `.env.glitchtip` on your computer: make a new one in GlitchTip and change it there.
The `…_GLITCHTIP_DSN` variables are not secrets: they are in every web page.

## Escalation

- Data was read or changed by a stranger, or nobody can rule it out: call the person who decides for Talk. Their name and number belong here,
  before you go live. The authority must know within 72 hours ([SEC-PII-09](../guide/rules/security/personal-data.md)).
- A change failed and the apps don't start: put the old value back and redeploy. For a database password, change it back in Postgres too.

## Notes

After a leak, write down what happened ([step 6 of production-down.md](production-down.md#6-write-down-why)). Related:
[server-lost.md](server-lost.md), [production-down.md](production-down.md).
