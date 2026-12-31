# Switches

Part of [Operations console](index.md).

## How it works

Three things can be switched off while the product is running, without a release:

| Switch | For everybody | For one customer | For example |
|---|---|---|---|
| Registration | Nobody can sign up. The console still creates users | Its organizations can't invite people | Only invited customers at the start |
| Login | Only super admins get in | Its organizations are closed | Repair work, or a customer who left |
| API | Programs with an API key are refused | Its programs are refused | A program that sends far too much |

The app itself doesn't count as "API": people go on working when that one is off.

They are in the database, not in environment variables. A change counts from the next request, in all copies of the backend, and it is in the audit log.

## OPS-SWITCH-01 Checked on every request

- **OPS-SWITCH-01a** The check is in the first guard, right after the session was found. With a login service, it is in `/verify`.
- **OPS-SWITCH-01b** So switching the login off also stops people who are logged in. Their sessions stay, and work again when it is back on.
- **OPS-SWITCH-01c** The login can **never** be off for super admins. Otherwise nobody could switch it on again.
- **OPS-SWITCH-01d** Both have to be on: the one for everybody, and the one of the customer. A user in two organizations of different customers can go on working in
  the other one.
- **OPS-SWITCH-01e** The refusal is a `403` with `LOGIN_DISABLED`, `API_DISABLED` or `REGISTRATION_DISABLED`, and the app shows a friendly page.

`switches.ts`:

```ts
import type { Pool } from "pg";

type Switch = "login" | "registration" | "api";

/** Whether something is on for everybody and, when a customer's organization is given, for that customer too. */
export async function isOn(pool: Pool, name: Switch, organizationId?: string): Promise<boolean> {
  const column = `${name}_enabled`;
  const { rows } = await pool.query<{ is_on: boolean }>(
    `select p.${column} and ($1::uuid is null or coalesce(c.${column}, false)) as is_on
     from platform_settings p
     left join organizations o on o.id = $1::uuid
     left join customers c on c.id = o.customer_id`,
    [organizationId ?? null],
  );
  return rows[0]?.is_on ?? false;
}
```

`refusal.ts`:

```ts
import type { Pool } from "pg";
import { isOn } from "./switches.js";

interface Caller {
  readonly user: { readonly role?: string | null; readonly mustChangePassword?: boolean | null };
  readonly session: { readonly activeOrganizationId?: string | null };
  readonly isProgram: boolean; // it came with an API key, not with a login
}

/** The code of the refusal when this caller can't go on right now. */
export async function refusalFor(pool: Pool, { user, session, isProgram }: Caller): Promise<string | undefined> {
  if (user.mustChangePassword) return "PASSWORD_CHANGE_REQUIRED";
  if (user.role === "super-admin") return undefined;
  const organizationId = session.activeOrganizationId ?? undefined;
  if (!(await isOn(pool, "login", organizationId))) return "LOGIN_DISABLED";
  if (isProgram && !(await isOn(pool, "api", organizationId))) return "API_DISABLED";
  return undefined;
}
```

## OPS-SWITCH-02 New logins and registrations

Signing up and logging in don't pass our guard, because Better Auth answers them. So it checks there too, in `auth.ts`:

```ts
databaseHooks: {
  user: {
    create: {
      before: async (_user, ctx) => {
        // Without a path it is a script or the console, not a visitor.
        if (ctx?.path === undefined || ctx.path === "/admin/create-user" || (await isOn(pool, "registration"))) return;
        throw new APIError("FORBIDDEN", { code: "REGISTRATION_DISABLED", message: "Registration is closed" });
      },
    },
  },
  session: {
    create: {
      before: async (session, ctx) => {
        const user = await ctx?.context.internalAdapter.findUserById(session.userId);
        if ((user as { role?: string } | null | undefined)?.role === "super-admin") {
          // A provider never asks for our second factor (OPS-04d).
          const isProvider = ctx?.path?.startsWith("/callback/") || ctx?.path === "/sign-in/social";
          if (isProvider) throw new APIError("FORBIDDEN", { code: "PASSWORD_NEEDED", message: "Log in with your password" });
          return;
        }
        if (await isOn(pool, "login")) return;
        throw new APIError("FORBIDDEN", { code: "LOGIN_DISABLED", message: "Logging in is switched off for now" });
      },
    },
  },
},
hooks: {
  before: createAuthMiddleware(async ({ path, request }) => {
    // With requireEmailVerification, Better Auth turns the refusal above into 200, "look into your emails". So this one comes first.
    if (path !== "/sign-up/email" || request === undefined || (await isOn(pool, "registration"))) return;
    throw new APIError("FORBIDDEN", { code: "REGISTRATION_DISABLED", message: "Registration is closed" });
  }),
},
```

- **OPS-SWITCH-02a** They are hooks of the database and not of one address. So they also hold for "log in with Google", and for ways that are added later. Only the answer to a sign-up with an email address needs the hook of that address too.
  They run while Better Auth holds a connection, so `pool` is never the one that it uses itself (AUTHN-IN-02e).
- **OPS-SWITCH-02b** For one customer, the endpoint that invites people asks `isOn(pool, "registration", organizationId)`.

## Checked with

Better Auth 1.7.32 and Postgres 17.11 (2026-12-24): each switch, for everybody and for one customer, with a user, a program, a super admin and somebody with a
temporary password. Not checked: API keys themselves, a login with Google, and Spring Boot.
