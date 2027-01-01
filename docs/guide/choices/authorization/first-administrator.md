# The First Administrator

Part of [Authorization](index.md). For a project with roles and without [organizations](../multitenancy/index.md). With an [operations console](../operations-console/index.md), use
[its own command](../operations-console/setup.md).

## How it works

Only an administrator can give somebody a role (AUTHZ-ROLE-01d). So who makes the first one? Two common answers are dangerous: a password in `.env` stays there for years, and "the
first one who signs up" may be a stranger.

We use a script inside the backend's container, as the operations console does. Only someone who already controls the server can start it.

```mermaid
flowchart TB
  start["create-admin --email you@example.com"] --> admin{"Is there an<br/>administrator already?"}
  admin -->|"yes, and no --additional"| stop["It stops"]
  admin -->|no| account{"Has the address<br/>an account?"}
  account -->|no| new["Makes one, and prints a link<br/>to choose a password"]
  account -->|"yes, confirmed"| role["The account gets the role"]
  account -->|"yes, not confirmed"| stop
```

## AUTHZ-ADMIN-01 One command, everywhere

| Where | Command |
|---|---|
| The full stack on your computer | `scripts/create-admin.sh you@example.com` |
| A server | `node dist/scripts/create-admin.js --email you@example.com`, in the backend's container |

- **AUTHZ-ADMIN-01a** It is the same in every project and every environment, and a line of `docs/go-live.md` asks for it.
- **AUTHZ-ADMIN-01b** It stops when there is an administrator already. For one more: `--additional`. After that, administrators give roles in the app.
- **AUTHZ-ADMIN-01c** The link goes to the terminal, never to a log. That is why it is started by hand, and not when the container starts.
- **AUTHZ-ADMIN-01d** An account gets the role only when its address is **confirmed**. Otherwise a stranger signs up with your address first, with a password that only they
  know, and you make them the administrator.
- **AUTHZ-ADMIN-01e** Giving the role is written to the log, with the user's ID ([AUTHZ-07](index.md)).

While you write code (`scripts/dev-up.sh`), nobody needs it: `scripts/seed.sh` makes `admin@example.test` ([DATA-SEED-02](../../rules/data/seed-and-test-data.md)).

## AUTHZ-ADMIN-02 The code

| Template | Copied to |
|---|---|
| [create-admin.ts](templates/nestjs/create-admin.ts) | `src/scripts/create-admin.ts` |
| [one-time-link.ts](templates/nestjs/one-time-link.ts) | `src/shared/authentication/one-time-link.ts` |

- **AUTHZ-ADMIN-02a** They need `auth.ts` with the admin plugin ([AUTHZ-ROLE-02](roles.md)). With a login service, they belong to that app.
- **AUTHZ-ADMIN-02b** The link opens the web app's page `/set-password`. It sends the token and the new password to Better Auth's `/reset-password`: the same page as for a
  forgotten password.
- **AUTHZ-ADMIN-02c** Spring Boot: the same command as an `ApplicationRunner` that runs only with the profile `create-admin`, with the same five rules. It isn't written here yet, and
  `scripts/create-admin.sh` finds only the one of NestJS.

## Checked with

Better Auth 1.7.32, NestJS 12.7 and Postgres 17.11, in the image of a small shop (2026-12-25), through `scripts/create-admin.sh`: the first one, a second one without and with `--additional`, no address,
the link used twice (the second time it is refused), logging in with the new password, an account whose address isn't confirmed (refused), and one that is (it could add a product). The log line was in the container's
log. Not checked: a login service, a real server, and Spring Boot.
