# Custom Roles

Part of [Authorization](index.md). Setting: `authorization: custom-roles`. Read [roles](roles.md) first.

## How it works

Every customer has an **organization**, and its people are members of it. Three roles are fixed: `owner`, `admin` and `member`. On top of them, a
customer makes roles for its own jobs, such as "bookkeeper", by ticking permissions from *our* list.

So the project still decides what *can* be done. Customers only decide who does it.

```mermaid
flowchart LR
  subgraph code["In our code"]
    permissions["All permissions"] --> fixed["owner, admin, member"]
  end
  subgraph database["In the database, per organization"]
    permissions --> custom["bookkeeper"]
  end
  fixed --> member["Mia, a member of Acme"]
  custom --> member
```

The same person can be an owner in one organization and a member in another. A question about rights is therefore always about one organization.

## AUTHZ-CUST-01 Better Auth's organization plugin does it

- **AUTHZ-CUST-01a** `organization({ ac, roles, dynamicAccessControl: { enabled: true, maximumRolesPerOrganization: 20 } })` in `auth.ts`. It takes the place
  of the admin plugin's roles for customers. There is always a maximum: without one, a customer can fill the table.
- **AUTHZ-CUST-01b** The tables `organizations`, `members`, `invitations` and `organization_roles` get our names and come from a migration, like the others
  ([AUTHN-09](../authentication/index.md)).
- **AUTHZ-CUST-01c** A project whose only backend is Spring Boot uses `service` for this. We don't build it a second time in Java.

The fixed roles, `organization-permissions.ts`:

```ts
import { type AccessControl, createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements, memberAc, ownerAc } from "better-auth/plugins/organization/access";

const statements = {
  ...defaultStatements,
  invoice: ["read", "create", "delete"],
  order: ["read", "read-all", "cancel"],
} as const;
const access = createAccessControl(statements);
/** For Better Auth's plugin (AUTHZ-ROLE-02). */
export const ac: AccessControl = access;

/** The roles every organization has. Customers add their own in the app. */
export const roles = {
  owner: access.newRole({ ...ownerAc.statements, invoice: ["read", "create", "delete"], order: ["read", "read-all", "cancel"] }),
  admin: access.newRole({ ...adminAc.statements, invoice: ["read", "create"], order: ["read", "read-all", "cancel"] }),
  member: access.newRole({ ...memberAc.statements, order: ["read", "cancel"] }),
};
```

## AUTHZ-CUST-02 Nobody gives rights they don't have

Better Auth refuses to *make* a role with rights the maker lacks. It doesn't check that when a role is *given*. An admin who may not delete
invoices could give themselves a role that the owner made for it.

This plugin closes that, for changing a member and for inviting one. `organization-roles.ts`:

```ts
import type { BetterAuthPlugin, DBAdapter } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { roles } from "./organization-permissions.js";

type Adapter = Pick<DBAdapter, "findMany" | "findOne">;
type Actions = Readonly<Record<string, readonly string[]>>;

const fixed = new Map<string, Actions>(Object.entries(roles).map(([name, role]) => [name, role.statements]));
const listOf = (actions: Actions) =>
  Object.entries(actions).flatMap(([thing, names]) => names.map((name) => `${thing}:${name}`));

/** What these roles may do in an organization, with the roles its customer made: "invoice:read". */
async function permissionsIn(adapter: Adapter, organizationId: string, names: readonly string[]): Promise<ReadonlySet<string>> {
  const custom = await adapter.findMany<{ role: string; permission: string }>({
    model: "organizationRole",
    where: [{ field: "organizationId", value: organizationId }],
  });
  return new Set([
    ...names.flatMap((name) => listOf(fixed.get(name) ?? {})),
    ...custom
      .filter(({ role }) => names.includes(role))
      .flatMap(({ permission }) => listOf(JSON.parse(permission) as Actions)),
  ]);
}

/** What a user may do in an organization. Undefined when they are not a member, or not any more. */
export async function permissionsOfMember(adapter: Adapter, organizationId: string, userId: string): Promise<ReadonlySet<string> | undefined> {
  const member = await adapter.findOne<{ role: string }>({
    model: "member",
    where: [{ field: "organizationId", value: organizationId }, { field: "userId", value: userId }],
  });
  return member === null ? undefined : permissionsIn(adapter, organizationId, member.role.split(","));
}

const GIVES_A_ROLE = new Set(["/organization/update-member-role", "/organization/invite-member"]);

export interface Login {
  readonly user: { readonly id: string };
  readonly session: { readonly activeOrganizationId?: string | null };
}

/**
 * A plugin that refuses to give somebody a role with rights that the giver doesn't have. Better Auth checks this only when a
 * role is made. `findLogin` asks Better Auth who is calling: a check before a request can't see a phone's login itself.
 */
export function safeRoles(findLogin: (headers: Headers) => Promise<Login | null>) {
  const handler = createAuthMiddleware(async ({ body, context: { adapter }, headers }) => {
    const login = headers === undefined ? null : await findLogin(headers);
    const organizationId: string | null | undefined = body.organizationId ?? login?.session.activeOrganizationId;
    if (login === null || !organizationId) throw new APIError("UNAUTHORIZED");
    const names = [body.role].flat().flatMap((role) => String(role).split(",")).map((name) => name.trim());
    const given = await permissionsIn(adapter, organizationId, names);
    const own = await permissionsOfMember(adapter, organizationId, login.user.id);
    if ([...given].every((permission) => own?.has(permission))) return;
    throw new APIError("FORBIDDEN", { code: "ROLE_HAS_MORE_RIGHTS", message: "You can't give a role with rights you don't have" });
  });
  return {
    id: "safe-roles",
    hooks: { before: [{ matcher: ({ path }) => path !== undefined && GIVES_A_ROLE.has(path), handler }] },
  } satisfies BetterAuthPlugin;
}
```

In `auth.ts`. The return type is written out, because `auth` is used inside its own definition:

```ts
plugins: [
  bearer(),
  safeRoles((headers): Promise<Login | null> => auth.api.getSession({ headers })),
  organization({ … }),
]
```

- **AUTHZ-CUST-02a** An integration test makes a role as owner, and tries to take it as admin: `403`. It runs again after every update of Better Auth, because
  the plugin depends on the names of its paths.

## AUTHZ-CUST-03 Checking a permission

One function answers who is asking, for which organization, and what they may do there. `caller.ts`:

```ts
interface Caller {
  /** Missing when no organization is chosen, or the user was removed from it. */
  organization?: string;
  permissions: string[];
}

export async function callerOf(
  adapter: Adapter,
  user: { id: string; role?: string | null },
  session: { activeOrganizationId?: string | null },
): Promise<Caller> {
  // The rights of the person, such as super-admin. A project without the operations console has none.
  const ofPerson = permissionsOf(user.role);
  const organization = session.activeOrganizationId;
  const ofMember = organization ? await permissionsOfMember(adapter, organization, user.id) : undefined;
  // The session keeps the organization of somebody who was removed. It must never go further than this.
  if (!organization || ofMember === undefined) return { permissions: [...ofPerson] };
  return { organization, permissions: [...new Set([...ofPerson, ...ofMember])] };
}
```

- **AUTHZ-CUST-03a** In the backend with the login, the first guard sets `request.user` with it: the ID, `organizationId` and the permissions. The rest is as in [AUTHZ-ROLE-03](roles.md).
- **AUTHZ-CUST-03b** With a login service, it is what goes into the token: `definePayload: async ({ user, session }) => callerOf((await auth.$context).adapter, user, session)`.
- **AUTHZ-CUST-03e** An endpoint that needs an organization and gets none answers `403` with `NO_ORGANIZATION`. That holds for `@AnyUser()` too: a removed member is still a user, but not of this
  organization.
- **AUTHZ-CUST-03f** The roles of a **person** are in `permissions.ts`, as in [AUTHZ-ROLE-02](roles.md): only `user: access.newRole({})`, and `super-admin` with the
  [operations console](../operations-console/index.md). `user` gives **no** rights, because everybody has it, also somebody who was removed from every organization. Those of a **member** are in `organization-permissions.ts`.

- **AUTHZ-CUST-03c** React asks `authClient.organization.hasPermission`. `checkRolePermission` doesn't know the roles that customers made.
- **AUTHZ-CUST-03d** The organization comes from the session, never from a field in the request. Better Auth lets a user only choose one they are a member of.

## AUTHZ-CUST-04 A permission that customers use is a promise

Customers have built roles with it. Renaming or removing one needs a migration of `organization_roles` in the same release, and a line in the changelog.

## Checked with

Better Auth 1.7.32 (2026-12-24), with phone and browser logins: making, giving and deleting roles, rights that the giver lacks, invitations, a stranger from
another organization, a removed member, and the maximum number of roles.
(2026-12-25) The token of a member, of one who was removed while the session still named the organization, and of a super admin without a membership.
