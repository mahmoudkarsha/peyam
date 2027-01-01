# Migration plan

<!-- How it works: docs/guide/choices/adopting/index.md. Keep this file up to date in the same commit as the work. Never write values of secrets or personal data here. -->

Started on 2026-12-31, on the local branch `refactor/move-to-guide`. Nothing is pushed.

## What is there

| App                                                            | Written in                                                                                                                                  | Who uses it                                  | Its page                                       |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- | ---------------------------------------------- |
| `apps/server` with `packages/shared`                           | NestJS, Mongoose, Better Auth, Socket.IO: 9,000 lines, 58 endpoints, 17 messages from the client and 21 to it, 4 email texts in 4 languages | The web app, the phone app, the media server | [api.md](api.md)                               |
| `apps/web`, the chat and the administration of an organization | React, Vite: 14,300 lines                                                                                                                   | People                                       | [web.md](web.md)                               |
| `apps/web`, the part `platform`                                | The same app                                                                                                                                | Us                                           | [operations-console.md](operations-console.md) |
| `apps/mobile`                                                  | Flutter: 9,000 lines                                                                                                                        | People, on Android. iPhone was never built   | [mobile.md](mobile.md)                         |

**Data:** MongoDB as a replica set, Redis, and files in SeaweedFS (S3). No production server and nothing to keep ([ADR 0001](../adr/0001-new-contract-and-database.md)).

**Runs by itself:** in the worker, with BullMQ: emails, push messages, the end of calls that nobody answers, recordings, and every day or every 30 seconds the clean-up of presence, old recordings and deleted organizations.

**Talks to:** a mail server, web push and Firebase, LiveKit with its webhook, coturn.

**Not moved:** signing in as another user, and everything with which the platform reaches recordings ([ADR 0006](../adr/0006-recordings-belong-to-the-organization.md), owner, 2026-12-31).

## How to start the old version

In a worktree of its own with a `.env` made from `.env.example`, never with the real one:

```bash
npm install && npm run build:shared
docker compose -p peyam-old -f deploy/docker-compose.dev.yml up -d     # with --profile recording for the recorder
npm run bootstrap-admin:dev -w @peyam/server -- --password '<any>'
npm run dev:server     # http://localhost:3000
npm run dev:worker
npm run dev:web        # http://localhost:5173
```

## Questions

| #   | Question                                                                             | Suggestion, and why                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Decision                                                                          |
| --- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| 1   | Which database?                                                                      | PostgreSQL, because it keeps the organizations apart by itself. Redis stays                                                                                                                                                                                                                                                                                                                                                                                                                        | **Yes** (owner, 2026-12-31)                                                       |
| 2   | May a super admin sign in as a user?                                                 | No                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | **No, removed** (owner)                                                           |
| 3   | How many organizations has a customer?                                               | One. We can raise it. The switcher is only for people in two or more                                                                                                                                                                                                                                                                                                                                                                                                                               | **Yes** (owner)                                                                   |
| 4   | May one person belong to two customers?                                              | No. The invitation is refused with a clear message                                                                                                                                                                                                                                                                                                                                                                                                                                                 | **No** (owner)                                                                    |
| 5   | How does a customer start?                                                           | In the console, by invitation or with a password. Also a public sign-up, with a switch that is off at first                                                                                                                                                                                                                                                                                                                                                                                        | **Yes** (owner)                                                                   |
| 6   | How do customers pay?                                                                | Plans with limits, paid by hand. 14 days after the end: read-only                                                                                                                                                                                                                                                                                                                                                                                                                                  | **Yes** (owner)                                                                   |
| 7   | How does an owner add people?                                                        | By invitation, or with a temporary password                                                                                                                                                                                                                                                                                                                                                                                                                                                        | **Yes** (owner)                                                                   |
| 8   | Who sees recordings?                                                                 | Only the owners of the organization. Kept for ever unless the owner sets a time                                                                                                                                                                                                                                                                                                                                                                                                                    | **Yes** (owner), [ADR 0006](../adr/0006-recordings-belong-to-the-organization.md) |
| 9   | A second step at the login?                                                          | Each user's choice; an owner can require it; always for super admins                                                                                                                                                                                                                                                                                                                                                                                                                               | **Yes** (owner)                                                                   |
| 10  | Are files checked for viruses?                                                       | Yes, with ClamAV                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | **Yes** (owner)                                                                   |
| 11  | Where do calls and recording run?                                                    | On the same server, as switches                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | **Yes** (owner), [ADR 0005](../adr/0005-calls-with-livekit-and-coturn.md)         |
| 12  | The phone app?                                                                       | Moves completely, Android and iPhone. iPhone can't be built here                                                                                                                                                                                                                                                                                                                                                                                                                                   | **Yes** (owner)                                                                   |
| 13  | How does it look?                                                                    | Like Hevseng, with Peyam's own colour                                                                                                                                                                                                                                                                                                                                                                                                                                                              | **Yes** (owner)                                                                   |
| 14  | The first language?                                                                  | The one of the browser or phone if we have it, else English                                                                                                                                                                                                                                                                                                                                                                                                                                        | **Yes** (owner)                                                                   |
| 15  | What does a super admin see of people?                                               | Name and email of everybody. Can block and sign out. Never chats, files or recordings                                                                                                                                                                                                                                                                                                                                                                                                              | **Yes** (owner)                                                                   |
| 16  | Deleting a customer?                                                                 | Closed at once, can be undone for 30 days, then erased                                                                                                                                                                                                                                                                                                                                                                                                                                             | **Yes** (owner)                                                                   |
| 17  | The name of the platform?                                                            | A setting, read when the app starts                                                                                                                                                                                                                                                                                                                                                                                                                                                                | **Yes** (owner)                                                                   |
| 18  | What happens to a call that should be recorded when the storage of the plan is full? | It is recorded all the same. The owners and the super admins are warned at 80 % and at 100 %; above 100 % new files in chats are refused until something is deleted or the plan is larger. **When the disk of the server itself is nearly full, a call that must be recorded can't start**, with a clear message, so that one customer can't stop Peyam for everybody. The threshold is the guide's `DISK_URGENT_PERCENT`, 90 % when nothing is set (PROD-DISK-02d). Super admins see only numbers | **Yes** (owner, 2026-12-31)                                                       |
| 19  | Which plans are there? (2027-01-01)                                                  | Starter: 10 people, 10 GB. Business: 50 people, 100 GB. Enterprise: any number of people, 1 TB. A new customer starts with 14 days of Starter as a trial. They are the first content of a fresh database: platform admins make, change and retire plans in the console, with price, trial and limits, and can give one customer other limits                                                                                                                                                       |

Two things people can do today are no longer possible, because the guide or the new database asks for it. The owner hears of them with the next report: old Office files (`.doc`, `.xls`, `.ppt`) are refused (SEC-IO-05b), and a person who is in two organizations sets their picture in each of them.

These follow from the guide and from the answers above, so the lead decided them:

| #   | Subject                                                     | Decision                                                                                                                                                                                                                                                                                                                                                                                                                  |
| --- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 19  | Contract                                                    | A new one by the guide, with generated clients ([ADR 0001](../adr/0001-new-contract-and-database.md))                                                                                                                                                                                                                                                                                                                     |
| 20  | Library for the database                                    | MikroORM, as `ddd` asks (TECH-DATA-01)                                                                                                                                                                                                                                                                                                                                                                                    |
| 21  | Areas of the API                                            | `organizations`, `authentication`, `chat`, `calls`, `operations`. Each asks only those before it. A later one hears from an earlier one by an event                                                                                                                                                                                                                                                                       |
| 22  | API keys and the switch for them                            | Left out: no program calls the API                                                                                                                                                                                                                                                                                                                                                                                        |
| 23  | Live connection                                             | Socket.IO, with the guide's rules ([ADR 0004](../adr/0004-live-connection-with-socket-io.md)). It has its own role `api-realtime`                                                                                                                                                                                                                                                                                         |
| 24  | Phone app                                                   | `distribution: store`, because the guide has no other way to an iPhone (DEP-DIST). An APK can still be sent by hand. **Confirmed** (owner, 2026-12-31): prepared for both stores                                                                                                                                                                                                                                          |
| 25  | Jenkins                                                     | Builds, scans and pushes the images. Checks and tests run on the owner's computer, as in Hevkar and Armanc ([ADR 0007](../adr/0007-tests-on-the-developers-computer.md)). The owner was told and didn't object                                                                                                                                                                                                            |
| 26  | Security faults of the old version                          | Closed in the new one, never moved                                                                                                                                                                                                                                                                                                                                                                                        |
| 27  | Questions of [contract-rules.md](contract-rules.md), part 4 | As suggested there. The switch for the second step is `secondStepRequired` in the organization's settings. A read-only organization gets the guide's `SUBSCRIPTION_ENDED` (PAY-03a)                                                                                                                                                                                                                                       |
| 28  | A call that nobody answered                                 | Leaves no recording: only the person who waited alone would be on it. The old version kept it. **Decided** (owner, 2027-01-01)                                                                                                                                                                                                                                                                                            |
| 29  | The technical way of a call that is over                    | Isn't said any more, in messages and in the list of recordings. No app showed it                                                                                                                                                                                                                                                                                                                                          |
| 30  | What a notification on the phone shows                      | Who wrote, in which conversation, and the text, as before. Google and Apple could read it, so the privacy page says so ([personal-data.md](../personal-data.md#third-parties)). **Decided** (owner, 2027-01-01)                                                                                                                                                                                                           |
| 31  | An owner deletes their own organization in the web app      | They type its name. It is closed at once. Only a super admin can bring it back, within 30 days; then it is erased. **Decided** (owner, 2027-01-01)                                                                                                                                                                                                                                                                        |
| 32  | Where the mail server is set                                | In the operations console, without a lock on the server. A change needs the password and the code, is in the audit log, and all super admins get an email. The risk that remains is accepted: somebody who changes it could read links for a new password. The second step protects an owner who has one ([ADR 0008](../adr/0008-the-mail-server-is-set-in-the-console.md#consequences)). **Decided** (owner, 2027-01-01) |

## Expected problems

| Problem                                                               | What we do                                                                                                               |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| A call can't be tested without a browser and a media server           | Rules of calls are in the domain and tested there. Browsers with a false camera and the real LiveKit run once at the end |
| Several copies of the API answer the same conversation                | Every test of the live connection runs against two copies                                                                |
| Row-level security in connections that stay open                      | Every message that comes in is one `runFor` of its own. Nothing keeps a transaction open                                 |
| Order and gaps of messages                                            | The number of a message is taken in the same transaction as the message, with the conversation's row locked              |
| Coolify and open UDP ports                                            | Looked up in the current documentation, and written down in `infra/README.md`                                            |
| Old and new texts about recordings say that the platform can see them | New texts in all four languages, marked for a native reader                                                              |

## Parts

- [x] The new folder and its choices
- [x] The contract describes the API
- [x] Shared code from Hevkar: settings, logging, errors, login, organizations, customers. The empty API starts
- [x] The tests for both versions can run: one passes on the old version
- [x] `packages/ui`, and the empty web app and console with the look of Hevseng
- [x] The API's modules ([api.md](api.md))
- [x] The web app ([web.md](web.md)) and the console ([operations-console.md](operations-console.md))
- [x] The phone app ([mobile.md](mobile.md))
- [x] New features, each with its tests: customers, members with a password, plans and payments, second step, sign-up, virus check, deletion that can be undone
- [x] Images, deployment and backups: everything runs from its images (2027-01-01, on a computer. A real server is in [go-live.md](../go-live.md))

## Fixes in the old version

Only urgent ones from now on.

| Date | What | Test | In the new version |
| ---- | ---- | ---- | ------------------ |

## Bugs for later

Found while reading the old version. The first four are about security: the new version doesn't have them.

- A super admin can list, play and delete every organization's recordings, switch recording on, and sign in as anybody.
- The API trusts every proxy header (`trust proxy: true`), so a caller can choose the address that its limits count.
- The message that a reply quotes is looked up without the organization.
- A quoted message can show something from before the reader joined the group.
- The title of a push message is always "Peyam", whatever the platform is called.
- A new user's language is always Kurmanji.
- The list of organizations asks the database once for each of them, and so does telling the members about a changed group.
- When the last admin of a group is removed from the organization, the group has no admin.
- A group's picture can be any file, also one that is no picture.
- A file of exactly the largest size is refused.
- An error 500 instead of a refusal: an admin makes or removes an owner, the only owner leaves, a taken short name.
- Nobody is told of changes in a group with more than 256 members.
- A browser still gets push messages after its user logged out.
- Group calls work although they are switched off, when recording is on.

## Before the replacement

- [x] A platform admin can't work without the second step: the API answers `SECOND_STEP_REQUIRED` to everything else
- [x] The driver of the old version is gone from `e2e/same-as-before/`, with its packages that `knip.json` lets pass: they come from the old version
- [x] The old local services can't be taken for the new ones: those are called `peyam-v2` and `peyam-v2-dev`. The data of the old ones (`peyam-dev_*`, `messenger-dev_*`) stays until the owner says that it may go
- [x] Every module, and every fix in the old version, is in the new one. Boxes that stay empty say why on the app's page
- [x] `new-version/.gitignore` hides what the old one hid, without `deploy/data/`, which doesn't exist
- [x] All tests in `e2e/same-as-before/` passed on both versions, on: 2027-01-01. 162 on each. On the new one, 41 of them show a difference that was decided (`support/new/decided.ts`)
- [x] A super admin can't reach a recording by any endpoint: the test of ADR 0006 passes (`e2e/recordings-stay-closed.test.ts`, 2027-01-01)
- [x] `guide check` finds nothing, except the open lines of `docs/go-live.md`, the signing key of the phone app, which only the owner can make (also there), and the five ports of calls ([ADR 0009](../adr/0009-calls-have-ports-of-their-own.md))
- [x] A real call: two people, a group, and one with recording. In browsers on one computer, 2027-01-01 (`e2e/calls.test.ts`, and "Trials by hand" in [infra/README.md](../../infra/README.md)). Not yet with phones and on a server
- [ ] The owner has used the new version, and said yes. On 2027-01-01 the owner ordered the replacement in the repo on this computer, as soon as the comparison had passed. Using it comes before it goes to a server
- [x] Small helpers of forms and dialogs that the web app and the console both have (`use-attempt`, form dialog, password dialog, temporary password) are one in `packages/ui`

## For the guide

What the move showed about the guide itself. The owner decides there.

Found with version 0.3.0, and worked around here:

- No way to allow a published port that isn't HTTP, such as those of calls (DEP-SRV-02, DEP-COOLIFY-01)
- The generated Coolify file has YAML anchors and `${BACKUP_DIR:?}`, which Coolify refuses. Required settings and memory limits are missing in it, and the console's `API_URL` is the address of the API
- Open streams and live connections count for the limit of overload
- `guide update` writes its block into `AGENTS.md` without empty lines around it
- The local Compose project is called `<project>-dev`, like that of an old version, and `dev-down.sh` removes what it doesn't know
- The restore runbook names a table without its schema, and a script that doesn't exist here
- Errors of the files backup can put names of files into the log. The mask of Caddy's log covers only what is behind the `?`
- Plans are only possible in a file of the code (PAY-PLAN-01), not in the console
- `scripts/e2e.sh` can't start the stack with more Compose files, and `scripts/down.sh` leaves the networks and volumes of those behind. Here `e2e.sh` passes its arguments on to `up.sh`
- The right `Write` of SeaweedFS lets somebody delete too: a login that may only write needs a policy
- After one wrong password, every later restore of Redis fails until the container is started again. The hint of the PostgreSQL restore names only the apps, not the password
- The runbook for Redis has the trigger and the impact of a database. The one for a lost server tells to delete the people on a list that is lost with the server
- `guide check`, Prettier, knip and the scan of the packages also read the worktrees in `.claude/`, and report their problems as those of the project
- On Windows, the commit hook fails when a commit has thousands of files: "the command line is too long". Its `dart format` also changes the guide's own pages
- The page about replacing the old version doesn't say that the hooks belong to the folder in which `pnpm install` ran last
- Generated texts of Flutter count as code without tests, unless they are in a folder `generated/`. `main.dart` counts too, although the page says that it doesn't
- The secret scan passes over the guide's pages only in the root, not while the new version is in `new-version/`
- `guide check` doesn't notice that an app lacks `dependency_validator`, which QUAL-DEAD-01 asks for: only `scripts/verify.sh` fails
- The runbook for a broken production names payments, the login of other companies and a switch for API keys, also in a project without them
