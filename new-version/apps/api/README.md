# api

The backend: the login, the organizations, and what super admins do with them.

## Table of Contents

- [Install](#install)
- [Usage](#usage)
  - [Local development](#local-development)
  - [Commands for an operator](#commands-for-an-operator)
- [Configuration](#configuration)
- [Contributing](#contributing)
- [License](#license)

## Install

From the root of this folder:

```bash
pnpm install
```

## Usage

With the local services running (`scripts/dev-up.sh`):

```bash
pnpm build                                                    # also the packages that it uses
scripts/with-env.sh --owner api pnpm --dir apps/api migrate   # brings the database up to date, as its owner
scripts/seed.sh api                                           # adds the example data. Running it again changes nothing
scripts/with-env.sh api pnpm --dir apps/api dev               # http://localhost:3000, and again after each change
pnpm --filter api test:unit                                   # without Docker
pnpm --filter api test                                        # everything, with coverage. Docker must run
pnpm --filter api lint                                        # types, linter and import rules
```

### Local development

The example data ([seed-data.ts](src/db/seed-data.ts)) is one organization, Example Bakery, with a person for each role. It only runs where `ENVIRONMENT` is `local` and every database is on this computer. All logins have the password `local-only-password`:

| Email                      | In Example Bakery             |
| -------------------------- | ----------------------------- |
| `owner@example.test`       | Owner                         |
| `admin@example.test`       | Admin                         |
| `member@example.test`      | Member                        |
| `super-admin@example.test` | Not a member: the super admin |

A super admin always needs a second step, so the example one has it already. Add this key to an authenticator app once, by hand: `NRXWGYLMFVXW43DZFVSXQYLNOBWGKLLTMVRXEZLU`. It gives the code after the password, also after the database was made new. Without an app: `oathtool --totp -b <key>`.

The organization has the default plan, paid for a year.

### Commands for an operator

In the container of the API:

```bash
# the first super admin: prints a link that works for one hour. After choosing the password, log in to the console, switch the
# second step on under your account, and log in again with the code. Until then everything else there is refused
node dist/scripts/create-super-admin.js --email somebody@example.test
# takes the role away from a super admin, logs them out everywhere and blocks the account. Not for the last one who can log in: make another
# one first, with create-super-admin and --additional. For the same address again, delete the account before
node dist/scripts/remove-super-admin.js --email somebody@example.test
# deletes the account of a person who asks for it, not of the only owner of an organization
node dist/scripts/delete-account.js <userId>
# undoes the deletion of an organization, for 30 days after it
node dist/scripts/restore-organization.js <organizationId>
# writes stored secrets again with the current key, after PII_KEY_CURRENT was changed
node dist/scripts/reencrypt.js
```

## Configuration

The values for a developer's computer are in [`.env.example`](../../.env.example). The limit for one address and the mail server aren't variables: a super admin changes them for the whole installation ([operator-settings](src/contexts/operations/features/operator-settings/README.md)).

| Variable                                                                 | Required      | Default      | Description                                                                                                                              |
| ------------------------------------------------------------------------ | ------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                                           | yes           |              | PostgreSQL, with the login of the app. `migrate` gets the one of the owner here                                                          |
| `DATABASE_POOL_SIZE`, `LOGIN_POOL_SIZE`                                  | no            | `10`, `5`    | The most connections of this process to the database, and of each of the login's two pools                                               |
| `MEMORY_CACHE_URL`                                                       | yes           |              | Redis for what may be lost                                                                                                               |
| `MEMORY_STORE_URL`                                                       | yes           |              | Redis for jobs and counters                                                                                                              |
| `BETTER_AUTH_SECRET`                                                     | yes           |              | Signs the session cookies, and locks the second factors. At least 32 characters                                                          |
| `BETTER_AUTH_SECRETS`                                                    | no            |              | Only after `BETTER_AUTH_SECRET` was changed, the newest first: `1:<new>`, later `2:<newest>,1:<new>`                                     |
| `SECURITY_EVENTS_KEY`                                                    | yes           |              | Makes accounts in the log unreadable. At least 32 characters                                                                             |
| `PII_KEYS`                                                               | yes           |              | What stored secrets are encrypted with: `1:<key>`, and `1:<key>,2:<key>` while a key is changed. `openssl rand -base64 32` makes one     |
| `PII_KEY_CURRENT`                                                        | yes           |              | The number of the key that new values are written with                                                                                   |
| `PLATFORM_NAME`                                                          | yes           |              | What the platform is called, in emails and in authenticator apps                                                                         |
| `CONTACT_EMAIL`, `CONTACT_PHONE`                                         | no            |              | Whom a customer asks for another plan. Shown to owners and admins                                                                        |
| `PUBLIC_URL`                                                             | yes           |              | The public address of this backend                                                                                                       |
| `WEB_ORIGIN`                                                             | yes           |              | The web app. Links in emails lead there                                                                                                  |
| `OPERATIONS_CONSOLE_ORIGIN`                                              | yes           |              | The operations console                                                                                                                   |
| `CORS_ORIGINS`                                                           | no            | none         | The web apps that may read the answers, with a comma between them                                                                        |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`             | yes           |              | The file storage                                                                                                                         |
| `S3_PUBLIC_ENDPOINT`                                                     | no            | the other    | Where browsers reach the storage, when that is another address                                                                           |
| `S3_REGION`                                                              | no            | `us-east-1`  | The region of the storage                                                                                                                |
| `MAX_UPLOAD_MIB`                                                         | no            | `100`        | The largest upload in MiB: what the virus check takes. An organization can only choose less                                              |
| `FILE_SCAN`                                                              | no            | `clamav`     | What looks for viruses. `test` finds only a harmless test text, and needs `ENVIRONMENT=local`                                            |
| `CLAMAV_HOST`                                                            | no            | `clamav`     | Where ClamAV is. While it is away, files wait                                                                                            |
| `CLAMAV_PORT`                                                            | no            | `3310`       | The port of ClamAV                                                                                                                       |
| `LIVEKIT_PUBLIC_URL`                                                     | no            |              | Where browsers and phones reach the media server, `https://<host>`. Without it there are no group calls                                  |
| `RECORDING_ENABLED`                                                      | no            | `false`      | Whether the media server has its recorder. Without it nobody can switch recording on                                                     |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`                                  | no            |              | The pair of keys for the notifications of browsers. Without it there are none                                                            |
| `VAPID_SUBJECT`                                                          | with the keys |              | Where a push service reaches whoever runs this server: `mailto:…` or `https://…`                                                         |
| `FCM_SERVICE_ACCOUNT`                                                    | no            |              | The service account of Firebase, as JSON or the base64 of it. Without it phones get no notifications, and don't ring                     |
| `LIVEKIT_URL`                                                            | no            |              | Where the app reaches the media server inside the network. Needed with `LIVEKIT_PUBLIC_URL`                                              |
| `LIVEKIT_API_KEY`                                                        | no            |              | What tokens and events of calls are signed with. Needed with `LIVEKIT_PUBLIC_URL`                                                        |
| `LIVEKIT_API_SECRET`                                                     | no            |              | Its secret, at least 32 characters. Needed with `LIVEKIT_PUBLIC_URL`                                                                     |
| `TURN_URLS`                                                              | no            |              | The relay for calls between two: `turn:<host>:3478?transport=udp`, several with commas. Without it there is none                         |
| `TURN_SECRET`                                                            | no            |              | What the relay knows too, at least 32 characters. Needed with `TURN_URLS`                                                                |
| `DISK_URGENT_PERCENT`                                                    | no            | `90`         | From how full the disk of the server is, a call that must be recorded can't start                                                        |
| `MAIL_CATCHER`                                                           | no            |              | `<host>:<port>` that gets every email while no mail server is stored. The app starts with it only when `ENVIRONMENT` is `local`          |
| `RUNS_RECEIVERS`                                                         | no            | `true`       | Whether this process does the jobs too. `false` for `api` and `api-realtime`, `true` for `api-worker`                                    |
| `LIVE_CONNECTIONS_PER_ORGANIZATION`                                      | no            | `2000`       | The most live connections of one organization at once, over all copies                                                                   |
| `PORT`                                                                   | no            | `3000`       | The port it listens on                                                                                                                   |
| `LOG_LEVEL`                                                              | no            | `info`       | The least important lines that are logged                                                                                                |
| `ENVIRONMENT`                                                            | no            | `production` | `local`, `staging` or `production`. Only `local` accepts the values of `.env.example`; an unknown one counts as `production`             |
| `ALLOW_PRIVATE_NETWORK`                                                  | no            | `false`      | The mail server and the push services of browsers may be in a private network. The app starts with it only when `ENVIRONMENT` is `local` |
| `OTEL_SERVICE_NAME`                                                      | no            | `api`        | The name of this process in logs and traces. The other `OTEL_*` variables are OpenTelemetry's own                                        |
| `OVERLOAD_MEMORY_PERCENT`, `OVERLOAD_DELAY_MS`, `OVERLOAD_OPEN_REQUESTS` | no            | 85, 500, 200 | Above these it refuses requests                                                                                                          |
| `STOP_TIMEOUT_SECONDS`                                                   | no            | 20           | How long open requests may take when it stops                                                                                            |
| `HEAVY_JOB_SECONDS`, `HEAVY_RESULT_ROWS`                                 | no            | 60, 5000     | Above these a job or a query is logged                                                                                                   |

**Guessing a password from many addresses.** After 30 wrong passwords for one account in an hour, the log has the warning `security.account_guessed` (again at 60, 120 and so on: a good reason for an alert, in the Grafana that gets the logs), and every address that the account doesn't know has 3 tries in 15 minutes instead of 5 in a minute. An address that one of the person's logins has, and a browser where they are logged in, have no such limit. Nobody is locked out ([login-guesses.ts](src/shared/authentication/login-guesses.ts)).

## Contributing

See [Contributing](../../README.md#contributing) in the root README. How a feature is built: [new-feature.md](docs/new-feature.md).

## License

UNLICENSED, as the whole repo
