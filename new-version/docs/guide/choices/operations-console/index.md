# Operations Console

**Choice, per project with [multitenancy](../multitenancy/index.md).** Whether we have an app of our own to manage the customers. Setting:
`operations-console:` in [`project.yml`](../../project-file.md): `no` (default) or `yes`.

## How it works

A SaaS product has two kinds of administrators, and they must not be mixed up:

| | Administrator of an organization | Super admin |
|---|---|---|
| Is | One of the customer's people | One of us |
| Works in | The normal app | The operations console |
| May | Invite colleagues, give roles, in their own organization | Create customers, switch things on and off, for everybody |
| Is made by | The organization's owner | A script on the server |

The console is a small web app at its own address. It is the most powerful part of the product, so everything about it is stricter: few people, few
functions, and everything they do is written down.

```mermaid
flowchart LR
  us["Super admin"] --> console["operations.example.com<br/>apps/operations-console"]
  users["Customers' people"] --> web["app.example.com"]
  console -->|"/v1/operations/"| backend["Backend with the login"]
  web -->|"/v1/"| backend
  backend --> tables[("customers, organizations,<br/>platform_settings, audit_log")]
```

A **customer** is the company that pays. It has one or more **organizations**, and each of those has its own data and members.

**When `no`:** there are only a few customers, and a script or SQL creates them. Most products need `yes` from about the fifth customer on.

## OPS-01 An app and an address of its own

- **OPS-01a** The console is `apps/operations-console`, of type `web`. It isn't a hidden page in the normal app: its code would reach every user's browser.
- **OPS-01b** Its endpoints start with `/v1/operations/`, and are in the feature `operations` of the backend that has the login. With `authentication: service`, that
  is `apps/authentication` (AUTHN-SVC-07), and `api:3000` below is `authentication:3000`.
- **OPS-01c** Caddy answers `404` for them at every other address, and `404` for the rest of the API at the console's address:

```caddyfile
{$API_HOST} {
	@operations path /v1/operations /v1/operations/*
	handle @operations {
		respond 404
	}
	handle {
		reverse_proxy api:3000
	}
}

{$OPERATIONS_CONSOLE_HOST} {
	@backend path /api/auth/* /v1/operations /v1/operations/*
	handle @backend {
		reverse_proxy api:3000
	}
	handle /v1/* {
		respond 404
	}
	handle {
		reverse_proxy operations-console:8080
	}
}
```

- **OPS-01d** Caddy only makes it harder to find. The backend checks the permission on each of these endpoints, like everywhere
  ([AUTHZ-03](../authorization/index.md)).
- **OPS-01e** The console's address is `OPERATIONS_CONSOLE_ORIGIN`. It is one of Better Auth's `trustedOrigins`, and `other-site.ts` accepts it next to `WEB_ORIGIN`.

## OPS-02 The super admin

- **OPS-02a** `super-admin` is a role of the *person* (Better Auth's `admin` plugin, `adminRoles: ["super-admin"]`). Roles in an organization belong to the
  *membership*. The two lists have no name in common except `user`.
- **OPS-02b** Nobody can give this role through the web, not even another super admin. Only [the script](setup.md) can.
- **OPS-02c** A super admin doesn't see the customers' data: no orders, no invoices. The database wouldn't show it either
  ([TENANT-04d](../multitenancy/index.md)).
- **OPS-02d** Logging in as a customer's user ("impersonation") is off. A project that needs it for support writes an ADR that names OPS-02: the customer agrees
  first, it ends by itself, and it is in the audit log.

## OPS-03 What it can do

The first version has these, and nothing else:

| Function | Details |
|---|---|
| List customers | With their organizations, number of members, and what is switched off |
| Create a customer | [By invitation, or with a password](customers.md) |
| Number of organizations | How many a customer may have. `1` is the default |
| Switches | [Registration, login and API](switches.md), for everybody or one customer |
| Plan and limits | With [`payments: by-hand`](../payments/by-hand.md) or `both` |
| Audit log | Who did what, and when |

Deleting a customer isn't a button. It follows [TENANT-07](../multitenancy/index.md).

## OPS-04 Two-factor is built in

- **OPS-04a** Better Auth's `twoFactor` plugin is there from the first version, with backup codes. Every super admin can switch it on for themselves.
- **OPS-04b** It is not required. While it is off, the console shows a reminder on every page.
- **OPS-04c** Someone who lost their phone and the backup codes gets a new account from the script (`--additional`), and the old one is banned.
- **OPS-04d** A login with Google or another provider never asks for our second factor. So a super admin can't log in that way, also not with the provider's token sent directly to `/sign-in/social`
  ([switches.md](switches.md)).

## Enforcement

| Check | Where |
|---|---|
| The app is there exactly when the setting says so | `guide check` (OPS-01) |
| Endpoints without a permission are closed | The guard ([AUTHZ-03](../authorization/index.md)) |
| A normal user gets `403` from each of these endpoints | Integration tests |
| The audit log can't be changed | The database ([OPS-05](tables.md)) |

## Contents

| Page | Covers |
|---|---|
| [Tables](tables.md) | `customers`, the switches and the audit log (OPS-05, OPS-06) |
| [Setup](setup.md) | The settings of Better Auth, and the first super admin |
| [Customers](customers.md) | Creating them, first passwords, the number of organizations |
| [Switches](switches.md) | Registration, login and API |
