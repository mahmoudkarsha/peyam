# Setting Up the Console

Part of [Operations console](index.md).

## How it works

Who creates the first administrator, when nobody can log in yet? Common answers are a password in `.env`, or "the first one who signs up is the
administrator". Both are dangerous: the password stays in a file for years, and the first one who signs up may be a stranger.

We use a script inside the backend's container. Only someone who already controls the server can start it. It prints a link that works once, so no password is
ever written down.

```mermaid
sequenceDiagram
  participant you as You, on the server
  participant script as create-super-admin
  participant browser as Browser
  you->>script: --email you@example.com
  script->>script: is there one already? then stop
  script-->>you: a link, valid for one hour
  you->>browser: open it, choose a password
```

## OPS-SETUP-01 The first super admin

```bash
docker compose exec api node dist/scripts/create-super-admin.js --email you@example.com
```

- **OPS-SETUP-01a** It is the same command in every project and every environment. It is in the getting started guide, and a line of `docs/go-live.md` asks for it.
- **OPS-SETUP-01b** It stops when there is a super admin already. For one more: `--additional`.
- **OPS-SETUP-01c** The link goes to the terminal, never to a log. That is why it is started by hand, and not when the container starts.

`create-super-admin.ts`:

```ts
import { randomUUID } from "node:crypto";
import { parseArgs } from "node:util";
import { auth, closePools, pool } from "./auth.js";
import { oneTimeLink } from "./one-time-link.js";

/** Creates a super admin and prints a link to set the password: create-super-admin --email you@example.com [--additional] */
async function main(): Promise<void> {
  const { email, additional } = parseArgs({ options: { email: { type: "string" }, additional: { type: "boolean" } } }).values;
  if (!email?.includes("@")) throw new Error("--email is required");
  const { rows } = await pool.query("select 1 from users where role = 'super-admin'");
  if (rows.length > 0 && !additional) throw new Error("there is a super admin already. For one more, add --additional");
  const { user } = await auth.api.createUser({ body: { email, name: email, role: "super-admin", data: { emailVerified: true } } });
  await pool.query("insert into audit_log (id, action, about_type, about_id) values ($1, 'super-admin.created', 'user', $2)", [randomUUID(), user.id]);
  console.log(`Open this within an hour:\n${await oneTimeLink(user.id, process.env["OPERATIONS_CONSOLE_ORIGIN"]!, 1)}`);
}

main()
  .catch((error: unknown) => { console.error(`create-super-admin: ${error instanceof Error ? error.message : String(error)}`); process.exitCode = 1; })
  .finally(closePools);
```

[one-time-link.ts](../authorization/templates/nestjs/one-time-link.ts) makes the link. Invitations use it too.

The page `/set-password` sends the token and the new password to Better Auth's `/reset-password`.

## OPS-SETUP-02 Better Auth

These parts are added to `auth.ts` ([in the backend](../authentication/in-backend.md)):

```ts
disabledPaths: ["/organization/create", ...ADMIN_PATHS],
plugins: [bearer(), admin({ ac, roles, adminRoles: ["super-admin"] }), organization({ … }), twoFactor({ issuer: "Shop operations" })],
```

- **OPS-SETUP-02a** Better Auth's own addresses for administrators, all under `/api/auth/admin/`, are closed with `disabledPaths`. Our endpoints call
  `auth.api.createUser(…)` and the others from inside, and write the audit log. Better Auth has no wildcard here: every path is written out.
- **OPS-SETUP-02b** A test asks for each path of the admin plugin over HTTP and expects `404`. It finds a new one after an update.
- **OPS-SETUP-02c** Our endpoints pass the caller's `headers` to `auth.api`. Better Auth then checks the role once more.

## Checked with

Better Auth 1.7.32 and Postgres 17.11 (2026-12-24): the script twice, with `--additional` and without an email; a link used twice; signing up as `super-admin`;
the closed addresses; and a login with two-factor, where the first step alone gives no session.
