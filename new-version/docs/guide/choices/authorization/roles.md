# Roles

Part of [Authorization](index.md). Setting: `authorization: roles`. The two other options build on it.

## How it works

A **permission** is one thing that can be done: `invoice:delete`. A **role** is a named list of permissions: an accountant may read and
create invoices. Users have one or more roles, and may do whatever one of them allows.

The lists are in the code. So they are reviewed, tested, and the same in every environment.

## AUTHZ-ROLE-01 One file has all roles and permissions

- **AUTHZ-ROLE-01a** When only the backend uses it, it is `shared/authorization/permissions.ts`. When React, or a login service, needs it too, it is the
  package `packages/authorization` (STR-WS-03).
- **AUTHZ-ROLE-01b** Roles are named after jobs (`accountant`), not after people or screens.
- **AUTHZ-ROLE-01c** New users get the role with the fewest rights. Better Auth calls it `user`.
- **AUTHZ-ROLE-01d** Only `admin` has `user:set-role`. Whoever can give roles can give themselves every role. The first one is made with
  [a command](first-administrator.md).

## AUTHZ-ROLE-02 With Better Auth

The file, `permissions.ts`:

```ts
import { type AccessControl, createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements } from "better-auth/plugins/admin/access";

/** Everything that can be done, by thing. */
const statements = {
  ...defaultStatements,
  invoice: ["read", "create", "delete"],
  order: ["read", "read-all", "cancel"],
} as const;
const access = createAccessControl(statements);
/** For Better Auth's plugin. The type is named, because in a package of its own the exact one no longer fits the plugin. */
export const ac: AccessControl = access;

/** What each role may do. */
export const roles = {
  user: access.newRole({ order: ["read", "cancel"] }),
  accountant: access.newRole({ invoice: ["read", "create"], order: ["read", "read-all"] }),
  admin: access.newRole({ ...adminAc.statements, invoice: ["read", "create", "delete"], order: ["read", "read-all", "cancel"] }),
};

type Statements = typeof statements;
/** One permission, such as "invoice:read". */
export type Permission = { [Thing in keyof Statements]: `${Thing}:${Statements[Thing][number]}` }[keyof Statements];

const statementsOf = new Map<string, Readonly<Record<string, readonly string[]>>>(
  Object.entries(roles).map(([name, role]) => [name, role.statements]),
);

/** Every permission of a user's roles, which Better Auth keeps as "user,accountant". An unknown role gives none. */
export function permissionsOf(roleNames: string | null | undefined): readonly Permission[] {
  const all = (roleNames ?? "").split(",").flatMap((name) =>
    Object.entries(statementsOf.get(name) ?? {}).flatMap(([thing, actions]) =>
      actions.map((action) => `${thing}:${action}` as Permission),
    ),
  );
  return [...new Set(all)];
}
```

`Permission` is a type, so `Needs("invoice:destroy")` doesn't compile.

- **AUTHZ-ROLE-02a** The [admin plugin](https://www.better-auth.com/docs/plugins/admin) gets the same file: `admin({ ac, roles })` in `auth.ts`.
  It adds the columns `role`, `banned`, `ban_reason` and `ban_expires` to `users`, and `impersonated_by` to `sessions`, through a migration
  ([AUTHN-IN-03](../authentication/in-backend.md)).
- **AUTHZ-ROLE-02b** `defaultStatements` and `adminAc.statements` stay in the lists. Without them, nobody may manage users.
- **AUTHZ-ROLE-02c** React gets the file too, and hides what the user may not do ([REACT-LOGIN-02](../stack/react/login.md)).

## AUTHZ-ROLE-03 The guard

Authentication runs first and puts the user on the request, with their permissions. This guard runs second. `authorization.guard.ts`:

```ts
import { type CanActivate, type ExecutionContext, ForbiddenException, Injectable, SetMetadata } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Permission } from "./permissions.js";

const NEEDS = "authorization:needs";

/** The permission an endpoint needs. */
export const Needs = (permission: Permission) => SetMetadata(NEEDS, permission);

/** Opens an endpoint to everybody who is logged in. */
export const AnyUser = () => SetMetadata(NEEDS, "any user");

/** Refuses a user without the endpoint's permission, and every endpoint that doesn't say what it needs. */
@Injectable()
export class AuthorizationGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const places = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>("authentication:public", places)) return true;
    const needed = this.reflector.getAllAndOverride<Permission | "any user">(NEEDS, places);
    const { user } = context.switchToHttp().getRequest();
    if (needed === "any user" || user.permissions.includes(needed)) return true;
    throw new ForbiddenException();
  }
}
```

```ts
@Needs("order:cancel")
@Delete(":id")
cancel(@CurrentUser() user: CurrentUser, @Param("id") id: string) { … }
```

- **AUTHZ-ROLE-03a** Both guards are global, in this order: `AuthenticationGuard`, then `AuthorizationGuard` (`APP_GUARD`, twice).
- **AUTHZ-ROLE-03b** With `authentication: in-backend`, the first guard sets
  `request.user = { id: session.user.id, permissions: permissionsOf(session.user.role) }`. A changed role counts from the next request.

## AUTHZ-ROLE-04 With a login service, permissions travel in the token

Backends in other languages can't read a TypeScript file. The login service works out the permissions and signs them:

```ts
definePayload: ({ user }) => ({ permissions: permissionsOf(user.role) })
```

| Stack | Checks |
|---|---|
| NestJS | The guard above, with `payload.permissions` |
| FastAPI | A dependency: `Depends(needs("invoice:delete"))`, on every router |
| Spring Boot | `@PreAuthorize("hasAuthority('invoice:delete')")`, with a `JwtAuthenticationConverter` that reads `permissions` |

- **AUTHZ-ROLE-04a** Caddy asks for a new token on every request (AUTHN-SVC-04), so a role that was taken away is gone at
  once. A token that a service keeps for itself works for up to 15 minutes more.
- **AUTHZ-ROLE-04b** Only permissions the backends use go into the token. When there are more than about 100, the roles go in instead, and each backend has the list.

## AUTHZ-ROLE-05 Spring Boot without Better Auth

Roles and permissions are an enum in `shared/authorization/`, given to Spring Security as authorities. `@PreAuthorize` asks for the permission, never for
`hasRole`. `anyRequest().denyAll()` comes last, after the paths of the API.

## Checked with

Better Auth 1.7.32 and NestJS 12 (2026-12-24): signing up as an administrator, giving yourself a role, unknown roles, a role that is taken away, a
banned user, and an endpoint that says nothing. Not checked: FastAPI and Spring Boot.
