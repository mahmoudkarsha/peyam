# Authorization

**Choice, per project with a login.** What decides what a user may do. Setting: `authorization:` in
[`project.yml`](../../project-file.md). Default: `roles`. Who the user *is* comes from [authentication](../authentication/index.md).

## How it works

### Two questions, always both

Take "Sara deletes invoice 42". The backend asks two questions:

1. **May Sara delete invoices at all?** That depends on her job. The answer is the same for every invoice.
2. **May Sara delete *this* invoice?** That depends on the invoice: is it her company's, and isn't it sent yet?

Most projects think of the first question and forget the second. Then every accountant can open the invoices of every customer, by
changing the number in the address. It is called *broken access control*, and OWASP ranks it as the first risk of web apps. No role can
prevent it, because a role knows nothing about invoice 42.

```mermaid
flowchart LR
  request["DELETE /v1/invoices/42"] --> one{"May this user<br/>delete invoices?"}
  one -->|no| forbidden["403"]
  one -->|yes| load["Load invoice 42"] --> two{"May they see<br/>this one?"}
  two -->|no| missing["404"]
  two -->|yes| three{"May it be deleted now?"}
  three -->|no| refused["403"]
  three -->|yes| done["Deleted"]
```

### The standard models

| Model | Decides by | In this guide |
|---|---|---|
| Roles (RBAC) | The user's job | Question 1: [roles](roles.md), [custom roles](custom-roles.md) |
| Attributes (ABAC) | Facts about the user, the thing and the moment | Question 2, in every project: [policies](policies.md) |
| Relations (ReBAC) | How the user is connected to the thing: owner, team, folder | Question 2, when users share: relations |
| Access lists (ACL) | A list of people on each thing | Not used. Relations do the same, and also know teams and folders |

### The options

| `authorization:` | What it adds to the policies | Choose it when |
|---|---|---|
| [`roles`](roles.md) | Fixed roles made of permissions, in the code | Most projects |
| [`custom-roles`](custom-roles.md) | Customers make their own roles in the app | Each customer has its own organization with its own jobs |
| `relations` | Users share single things, or whole folders, with others | It works like Google Drive or Notion |
| `none` | Nothing | All users may do the same, each with their own things |

Who gives out the first role, when nobody has one yet: [the first administrator](first-administrator.md).

## AUTHZ-01 The project declares it

- **AUTHZ-01a** `project.yml` says which option the project uses.
- **AUTHZ-01b** A central policy service, such as Cerbos or OPA, needs an ADR that names AUTHZ-01. It is one more service that every
  request waits for. It pays off when several backends in different languages share the same complicated rules.

## AUTHZ-02 The backend decides

Every rule is checked in the backend, on every request. A web or phone app hides a button that would be refused, so that the user isn't
disappointed. That is comfort, not protection: anybody can send the request without the button.

## AUTHZ-03 Closed unless it says what it needs

- **AUTHZ-03a** Every endpoint says which permission it needs, or that any logged-in user may call it. One that says nothing is refused,
  also for an administrator.
- **AUTHZ-03b** Background jobs, message handlers and imports check too when they act for a user.

## AUTHZ-04 The code asks for a permission, never for a role

`Needs("invoice:delete")`, not `isAdmin`. Roles change with the company, and actions hardly do. When a new role may also delete
invoices, one line in the list of roles changes, and nothing in the code.

- **AUTHZ-04a** A permission is `<thing>:<action>`: the entity in the singular, and a verb. `invoice:read`, `order:cancel`.
- **AUTHZ-04b** Seeing things of others is a permission of its own: `order:read` is for your own, `order:read-all` for everybody's.

## AUTHZ-05 What a refusal says

| Case | Answer |
|---|---|
| The user lacks the permission | `403` with `FORBIDDEN` |
| The thing isn't theirs to see | `404` with its own code, such as `ORDER_NOT_FOUND`, exactly as if it didn't exist |
| They may see it, but not do this now | `403`, or `409` with a business code when its state is the reason |

A `403` for somebody else's order would tell that order 42 exists.

## AUTHZ-06 Tested with two users

- **AUTHZ-06a** Every endpoint that takes an ID has an integration test in which another user asks for it and gets `404`.
- **AUTHZ-06b** Every permission has a test with a user who has everything *except* it.
- **AUTHZ-06c** Lists have the same test: user A's list never holds something of user B.

## AUTHZ-07 Changing rights leaves a trace

A changed role or permission is written to the log: who changed it, for whom, and from what to what
([logging](../../rules/observability/logging.md)).

## Enforcement

| Check | Where |
|---|---|
| The setting fits the project | `guide check` (AUTHZ-01) |
| An endpoint without a stated permission is closed | The guard (AUTHZ-03) |
| A misspelled permission | The compiler ([AUTHZ-ROLE-02](roles.md)) |
| Another user's things stay hidden | Integration tests (AUTHZ-06) |
| The rest | Review |
