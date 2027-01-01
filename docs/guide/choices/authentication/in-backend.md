# Authentication in the Backend

Part of [Authentication](index.md). Setting: `authentication: in-backend`.

## How it works

The library runs inside the one backend. It answers everything under `/api/auth/` itself: signing up, logging in, logging out. For every
other request, a **guard** asks it who is calling, before our own code runs.

```mermaid
flowchart LR
  client["Browser or phone"] --> caddy["Caddy"] --> guard
  subgraph backend["Backend"]
    guard["AuthenticationGuard"] -->|"logged in"| feature["orders, invoices, …"]
    library["Better Auth: /api/auth/"]
    guard -.->|"who is this?"| library
  end
  library --> db[("users, sessions")]
```

Caddy only passes requests on. It knows nothing about logins here.

## AUTHN-IN-01 One backend has the login

`in-backend` is for a project with one backend that users talk to. A second one can't ask who is calling without going through the
first. Then `service` is simpler.

## AUTHN-IN-02 NestJS with Better Auth

All of it is in `shared/authentication/`:

| File | What it is |
|---|---|
| `auth.ts` | Better Auth and its settings. The name is Better Auth's own (STYLE-NAME-10d) |
| `authentication.guard.ts` | The guard, `@Public()` and `@CurrentUser()` |
| `other-site.ts` | Refuses changes that another website started |
| `in-our-form.ts` | Gives Better Auth's refusals the form of all others |

- **AUTHN-IN-02a** We use Better Auth itself, without the community package for NestJS. The guard below is all it would add, and it
  keeps Better Auth's version in our own hands.
- **AUTHN-IN-02b** The guard is global (`APP_GUARD`), so a new endpoint is closed until it says `@Public()` (AUTHN-03).
- **AUTHN-IN-02c** `configure-app.ts` ([TEST-TOOL-03a](../../rules/testing/tools.md)) switches Nest's body parser off, adds Better Auth, and switches the parser on again
  after it. Better Auth must read the request's body itself.
- **AUTHN-IN-02d** Each connection pool has an `error` listener. Without one, a restart of the database stops the whole app.
- **AUTHN-IN-02e** Better Auth has a pool that nothing else uses, and our own questions around the login (the guard, `databaseHooks`) go through
  another one. Better Auth keeps a connection while it makes an account, and a `before` hook runs in the middle of that. If the hook asks for a
  connection from the same pool, five people who sign up at the same moment hold all five, and wait for a sixth forever. Both pools have a
  `connectionTimeoutMillis`, so that a missing connection is an error and not a request that hangs.

`auth.ts`:

```ts
import { betterAuth } from "better-auth";
import { bearer } from "better-auth/plugins";
import { randomUUIDv7 } from "node:crypto";
import { Pool } from "pg";

function createPool(): Pool {
  const created = new Pool({ connectionString: process.env.DATABASE_URL, max: 5, connectionTimeoutMillis: 10_000 }); // TECH-DATA-01a
  // Without this, a lost connection stops the whole app.
  created.on("error", (error) => { console.error("database connection lost", error.message); });
  return created;
}

/** For our own questions, in the guard and in hooks. Never the one of Better Auth (AUTHN-IN-02e). */
export const pool = createPool();
const libraryPool = createPool();

/** When the app stops, and at the end of a script. */
export const closePools = async (): Promise<void> => { await Promise.all([pool.end(), libraryPool.end()]); };

const times = { createdAt: "created_at", updatedAt: "updated_at" };

/** Better Auth: who the users are, and their sessions. */
export const auth = betterAuth({
  baseURL: process.env.PUBLIC_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins: [process.env.WEB_ORIGIN!],
  database: libraryPool, // nothing else uses it
  advanced: { database: { generateId: () => randomUUIDv7() } },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 12,
    requireEmailVerification: true, // AUTHN-08c
    revokeSessionsOnPasswordReset: true, // AUTHN-06b
    sendResetPassword: async ({ user, url }) => sendLater("reset-password", user.id, url),
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true, // whoever lost the first email gets another one
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => sendLater("verify-email", user.id, url),
  },
  user: { modelName: "users", fields: { ...times, emailVerified: "email_verified" } },
  session: {
    modelName: "sessions",
    fields: { ...times, userId: "user_id", expiresAt: "expires_at", ipAddress: "ip_address", userAgent: "user_agent" },
  },
  account: {
    modelName: "accounts",
    fields: {
      ...times, userId: "user_id", accountId: "account_id", providerId: "provider_id", accessToken: "access_token",
      refreshToken: "refresh_token", idToken: "id_token", accessTokenExpiresAt: "access_token_expires_at",
      refreshTokenExpiresAt: "refresh_token_expires_at",
    },
  },
  verification: { modelName: "verifications", fields: { ...times, expiresAt: "expires_at" } },
  plugins: [bearer()], // phones send their session in a header
});
```

`sendLater` is the project's own function. It adds a job, or without jobs starts sending and doesn't wait for it ([DES-MAIL-03](../../rules/design/email.md)). With waiting, the answer would take
longer for an address that has an account, and so tell strangers who has one. The link is a secret: it isn't logged, and the job is deleted after it is done.

`other-site.ts`:

```ts
const READS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Whether another website may have made the browser send this change, with the user's cookie (SEC-HTTP-06). */
export function mayComeFromAnotherSite(method: string, headers: Headers): boolean {
  if (READS.has(method) || headers.has("authorization")) return false;
  return headers.get("origin") !== process.env.WEB_ORIGIN;
}
```

`authentication.guard.ts`:

```ts
import { type CanActivate, createParamDecorator, type ExecutionContext, ForbiddenException, Injectable, SetMetadata, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "./auth.js";
import { mayComeFromAnotherSite } from "./other-site.js";

const PUBLIC = "authentication:public";

/** Opens an endpoint to everybody. */
export const Public = () => SetMetadata(PUBLIC, true);

/** The user who is logged in. */
export const CurrentUser = createParamDecorator((_: unknown, context: ExecutionContext) => context.switchToHttp().getRequest().user);

/** Refuses every request without a login, except on endpoints marked with `@Public()`. */
@Injectable()
export class AuthenticationGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC, [context.getHandler(), context.getClass()])) return true;
    const request = context.switchToHttp().getRequest();
    const headers = fromNodeHeaders(request.headers);
    if (mayComeFromAnotherSite(request.method, headers)) throw new ForbiddenException();
    const session = await auth.api.getSession({ headers });
    if (session === null) throw new UnauthorizedException();
    request.user = session.user;
    return true;
  }
}
```

`main.ts`:

```ts
const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false });
app.use("/api/auth", toNodeHandler(async (request) => inOurForm(await auth.handler(request)))); // from "better-auth/node"
app.useBodyParser("json", { limit: "1mb" }); // SEC-IO-01d
```

`in-our-form.ts` gives Better Auth's refusals the form of all others (DES-ERR-05). Its own `code` stays, because its client for the browser needs it:

```ts
/** A refusal of Better Auth as Problem Details, with the header that says how long to wait (SEC-HTTP-07c). */
export async function inOurForm(answer: Response): Promise<Response> {
  if (answer.status < 400) return answer;
  const headers = new Headers(answer.headers);
  const wait = headers.get("x-retry-after");
  if (wait !== null) headers.set("retry-after", wait);
  headers.set("content-type", "application/problem+json");
  headers.delete("content-length");
  const said = await answer.json().catch(() => ({})) as { code?: string; message?: string };
  const code = answer.status === 429 ? "RATE_LIMITED" : (said.code ?? "UNAUTHENTICATED");
  const title = said.message ?? "The request was refused";
  return new Response(JSON.stringify({ ...said, type: "about:blank", title, status: answer.status, code }), { status: answer.status, headers });
}
```

The codes under `/api/auth/` are Better Auth's own, such as `INVALID_EMAIL_OR_PASSWORD`. They aren't in `errors.yaml`, because these addresses aren't in our
contract. How the web app shows them, and where the links in the emails lead: [logging in with React](../stack/react/login.md).

In a real app, the settings come from the config module ([SEC-SECRET-05](../../rules/security/secrets.md)) and the error goes to the logger.

| Variable | What it is |
|---|---|
| `BETTER_AUTH_SECRET` | A secret: `openssl rand -hex 32`. A new value logs everybody out |
| `PUBLIC_URL` | The backend's public address |
| `WEB_ORIGIN` | The web app's address, without a slash at the end |

## AUTHN-IN-03 The tables come from a migration

Better Auth prints the SQL it needs. That SQL goes into a normal migration, after changing the type of `id` and `user_id` from `text`
to `uuid`:

```ts
import { getMigrations } from "better-auth/db/migration";
console.log(await (await getMigrations(auth.options)).compileMigrations());
```

- **AUTHN-IN-03a** The same is done after adding a plugin or updating Better Auth: it prints only what is missing.
- **AUTHN-IN-03b** `runMigrations()` is never called by the app ([migrations](../../rules/migrations/index.md)).

## AUTHN-IN-04 Spring Boot with Spring Security

- **AUTHN-IN-04a** Sessions are kept in the database with Spring Session (`spring-session-jdbc`), so a logout holds everywhere and a
  restart logs nobody out.
- **AUTHN-IN-04b** `anyRequest().authenticated()` is the last line of the rules, after the short list of public paths (AUTHN-03).
- **AUTHN-IN-04c** Passwords are hashed by `PasswordEncoderFactories.createDelegatingPasswordEncoder()`. It writes the method in front of
  the hash, so a stronger one can be used later without resetting passwords.
- **AUTHN-IN-04d** Spring's CSRF protection stays on for browsers.

## Checked with

Better Auth 1.7.32, NestJS 12, Postgres 17.11 (2026-12-24): browser and phone logins, public endpoints, made-up tokens, changes from
another website, logging out, and a database that stops and comes back.
(2026-12-25) Signing up, no login before the address is confirmed, a second email, a forgotten password that ends all sessions. Not checked: Spring Boot.
