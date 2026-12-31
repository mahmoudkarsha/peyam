# API Keys

Part of [Authentication](index.md). Only for a project whose API is also used by programs that customers write.

## How it works

A person logs in with a password, and gets a session. A program can't do that: nobody is there to type, and it runs for years. It gets an **API key** instead, one long random text that it sends with
every request:

```text
Authorization: Bearer shop_mGQQdiTQtXJVWDrfLCzr…
```

Whoever has the key is the customer. So it is treated like a password: we store only its hash, show it once, and can't show it again.

```mermaid
flowchart LR
  person["Person"] -->|"session"| guard["Authentication guard"]
  program["Customer's program"] -->|"API key"| guard
  guard -->|"organization, permissions"| rights["Authorization guard"]
  rights --> feature["Feature"]
```

A key belongs to an **organization**, not to the person who made it. When that person leaves, the customer's shop must go on. After the guard, the rest of the app sees the same as with a user: an organization and a
list of permissions. Only the [public endpoints](../../rules/api/public-and-internal.md) take a key at all.

## AUTHN-KEY-01 The library does it

Better Auth's [API key plugin](https://www.better-auth.com/docs/plugins/api-key) makes, hashes and checks the keys (AUTHN-02), in the same version as Better Auth. In `auth.ts`, next to the organization plugin:

```ts
import { apiKey } from "@better-auth/api-key";

/** What every key starts with: the project's name. */
export const KEY_PREFIX = "shop_";

plugins: [
  …
  apiKey(
    {
      references: "organization",
      defaultPrefix: KEY_PREFIX,
      requireName: true,
      startingCharactersConfig: { charactersLength: KEY_PREFIX.length + 4 },
      keyExpiration: { defaultExpiresIn: 365 * 86_400, maxExpiresIn: 365 },
      rateLimit: { enabled: false }, // its default is 10 requests per DAY
    },
    {
      schema: {
        apikey: {
          modelName: "api_keys",
          fields: {
            ...times, configId: "config_id", referenceId: "organization_id", expiresAt: "expires_at", lastRequest: "last_request_at",
            requestCount: "request_count", refillInterval: "refill_interval", refillAmount: "refill_amount", lastRefillAt: "last_refill_at",
            rateLimitEnabled: "rate_limit_enabled", rateLimitTimeWindow: "rate_limit_time_window", rateLimitMax: "rate_limit_max",
          },
        },
      },
    },
  ),
]
```

- **AUTHN-KEY-01a** The prefix is the project's name. Then everybody sees what a found key belongs to, and tools that look for secrets can find it.
- **AUTHN-KEY-01b** The plugin's own limit is off. It is **10 requests a day** when nobody sets it, and the eleventh would get a `401`. The app's rate limit does this instead, counted for each key
  ([SEC-HTTP-07](../../rules/security/http.md)).
- **AUTHN-KEY-01c** `enableSessionForAPIKeys` stays off. It would make a key into a login of a user, with everything that user may do.
- **AUTHN-KEY-01d** The plugin's own addresses are closed, because they know nothing of our rules:
  `disabledPaths: ["/api-key/create", "/api-key/update", "/api-key/delete", "/api-key/get", "/api-key/list"]`. The feature `api-keys` has ours: `/v1/api-keys`, internal, with the permissions `apiKey:create`,
  `apiKey:read` and `apiKey:delete`. They are in the organization's roles too, because the plugin checks them itself.

## AUTHN-KEY-02 The table

A normal migration makes `api_keys` (AUTHN-09c), with one thing that the plugin doesn't do:

```sql
constraint api_keys_organization_id_fkey foreign key (organization_id) references organizations (id) on delete cascade
```

**Without it, the keys of a deleted customer go on working.** The table has no row-level security, like `sessions`: it is read to find out which organization is calling.

## AUTHN-KEY-03 Checking a key

`shared/authentication/api-keys.ts`:

```ts
import { ForbiddenException } from "@nestjs/common";
import { auth, KEY_PREFIX, pool } from "./auth.js";
import type { Permission } from "./permissions.js";

/** A customer's program that calls with a key. It belongs to an organization and is no user. */
export interface KeyCaller {
  readonly keyId: string;
  readonly organizationId: string;
  readonly permissions: readonly Permission[];
}

/** The key of a request, if it has one. A phone's login is in the same header, but doesn't start like a key. */
export function keyIn(headers: Headers): string | undefined {
  const token = headers.get("authorization")?.replace(/^Bearer /i, "");
  return token?.startsWith(KEY_PREFIX) ? token : undefined;
}

/** Who calls with this key. Undefined when the key is wrong, expired or deleted. */
export async function callerOfKey(key: string): Promise<KeyCaller | undefined> {
  const { valid, key: found } = await auth.api.verifyApiKey({ body: { key } });
  if (valid && found !== null) return { keyId: found.id, organizationId: found.referenceId, permissions: listOf(found.permissions) };
  // Without the database, the library says "invalid" too. This throws then, so the answer is a 5xx and not a 401 (AUTHN-07b).
  await pool.query("select 1");
  return undefined;
}

/** Makes a key, and returns it for the only time. Nobody gives a key a right that they don't have themselves. */
export async function createKey(
  maker: { readonly id: string; readonly organizationId: string; readonly permissions: readonly Permission[] },
  { name, permissions }: { readonly name: string; readonly permissions: readonly Permission[] },
): Promise<{ id: string; key: string }> {
  if (!permissions.every((permission) => maker.permissions.includes(permission))) throw new ForbiddenException();
  const { id, key } = await auth.api.createApiKey({
    body: { name, organizationId: maker.organizationId, userId: maker.id, permissions: byThing(permissions) },
  });
  return { id, key };
}

/** `{ order: ["read"] }` as `["order:read"]`. */
function listOf(permissions: Readonly<Record<string, readonly string[]>> | null | undefined): readonly Permission[] {
  return Object.entries(permissions ?? {}).flatMap(([thing, actions]) => actions.map((action) => `${thing}:${action}` as Permission));
}

/** `["order:read"]` as `{ order: ["read"] }`, which is how the library keeps them. */
function byThing(permissions: readonly Permission[]): Record<string, string[]> {
  const things: Record<string, string[]> = {};
  for (const permission of permissions) {
    const [thing = "", action = ""] = permission.split(":");
    (things[thing] ??= []).push(action);
  }
  return things;
}
```

In the [guard](in-backend.md), before the session is looked up:

```ts
const key = keyIn(headers);
if (key !== undefined) {
  const caller = await callerOfKey(key);
  if (caller === undefined) throw new UnauthorizedException();
  if (this.reflector.getAllAndOverride<boolean>(TAKES_KEYS, [context.getHandler(), context.getClass()]) !== true) throw new ForbiddenException();
  request.user = caller;
  return true;
}
```

```ts
const TAKES_KEYS = "authentication:takes-keys";
/** Lets customers' programs call an endpoint with an API key. In the contract it has `x-internal: false`. */
export const TakesApiKeys = () => SetMetadata(TAKES_KEYS, true);
```

- **AUTHN-KEY-03a** An endpoint without `@TakesApiKeys()` answers `403` to a key. `/v1/operations/` never has it.
- **AUTHN-KEY-03b** `401` for a wrong, expired or deleted key, without saying which. `403` for a missing permission: the guard asks the library only for the key, and checks permissions itself, because the library calls both
  "not found".
- **AUTHN-KEY-03c** A switched-off organization ([switches](../operations-console/switches.md)) is refused with a key as with a login.
- **AUTHN-KEY-03d** Logs have `api_key_id`, never the key. What a key changed is recorded as done by that key.

## AUTHN-KEY-04 Making and deleting

- **AUTHN-KEY-04a** Whoever makes a key chooses its permissions, and can give only those they have (`createKey` above). Nothing is ticked at the beginning.
- **AUTHN-KEY-04b** The key is in the answer of `POST /v1/api-keys`, and nowhere else. The page says that it is shown only now.
- **AUTHN-KEY-04c** A key ends after a year at most. The owners get an email 30 days and 7 days before.
- **AUTHN-KEY-04d** There can be several keys at once. So a new one is put in place before the old one is deleted, and nothing stands still.
- **AUTHN-KEY-04e** The list shows the name, the first letters, the permissions, who made it, when it was last used and when it ends. Making and deleting are in the audit log (AUTHZ-07), because the plugin deletes the
  row, also of an expired key.

## AUTHN-KEY-05 Never in a browser or a phone

A key in a web page or an app can be read by everybody who has it (SEC-CALL-05). The public docs say so. When a customer's *web page* has to call us, their backend asks for a **short token** for one of
their users, and only that goes to the browser. How such a token looks is the project's decision, in an ADR that names AUTHN-KEY-05.

## Enforcement

| Check | Where |
|---|---|
| Internal endpoints refuse keys, public ones don't | Integration test ([API-PUB-04](../../rules/api/public-and-internal.md)) |
| A key of a deleted organization is refused | Integration test |
| The rest | Review |

## Checked with

Better Auth and its plugin 1.7.32, NestJS 12.7, Postgres 17 (2026-12-25): a key with and without the permission, on an internal endpoint, wrong, expired, deleted, of a deleted organization, and while the database was
stopped (`500`); a phone's login in the same header; a maker without the right; the closed addresses. One key was checked about 250 times a second with 50 requests at once: each check writes when it was last used.
**Not tried**: `authentication: service`, FastAPI and Spring Boot.
