# Customers

Part of [Operations console](index.md).

## How it works

Creating a customer makes four things: the customer, its first organization, a user, and that user's membership as `owner`. The only question is how the owner
gets a password. The console offers both ways:

| | Invitation (recommended) | Setting a password |
|---|---|---|
| The super admin gives | A name and an email address | The same, and a temporary password |
| The owner gets | A link by email, valid for 7 days | The password, from the super admin |
| We know the password | Never | Until the first login |
| Choose it when | Normally | Email doesn't arrive, or during a phone call |

## OPS-CUST-01 By invitation

- **OPS-CUST-01a** The user is created without a password: `auth.api.createUser({ headers, body: { email, name, data: { emailVerified: true } } })`. The email has
  a [one-time link](setup.md). Whoever opens it has shown that the address is theirs.
- **OPS-CUST-01b** The console shows "invited" until the first login, and can send a new link.

## OPS-CUST-02 With a password

- **OPS-CUST-02a** The user is created with the password and `data: { mustChangePassword: true }`.
- **OPS-CUST-02b** Until they choose their own, every endpoint answers `403` with `PASSWORD_CHANGE_REQUIRED`, and the app shows only that form.
- **OPS-CUST-02c** The new one has to be different. Better Auth doesn't check that by itself.
- **OPS-CUST-02d** The console makes up the temporary password and shows it once. It is not in an email, the audit log or a log.

In `auth.ts`:

```ts
user: {
  additionalFields: {
    mustChangePassword: { type: "boolean", fieldName: "must_change_password", defaultValue: false, input: false },
  },
},
databaseHooks: {
  account: {
    update: {
      after: async (account, ctx) => {
        if (account.password) await ctx?.context.internalAdapter.updateUser(account.userId, { mustChangePassword: false });
      },
    },
  },
},
hooks: {
  before: createAuthMiddleware(async ({ path, body }) => {
    if (path !== "/change-password" || body.newPassword !== body.currentPassword) return;
    throw new APIError("FORBIDDEN", { code: "SAME_PASSWORD", message: "Choose a new password" });
  }),
},
```

`input: false` is important: without it, users could switch it off themselves. When the console sets a new password for somebody, it sets
`mustChangePassword` **after** that, because the hook has just switched it off.

## OPS-CUST-03 The number of organizations

- **OPS-CUST-03a** `customers.max_organizations` says how many a customer may have. "More than one" is simply a higher number, so there is no second switch.
- **OPS-CUST-03b** An owner creates further ones in the normal app, through our endpoint. Better Auth's `/organization/create` is closed.
- **OPS-CUST-03c** The place is taken **before** the organization is made, in one statement. Two requests at the same moment can't both get the last one:

  ```sql
  update customers set organization_count = organization_count + 1
  where id = $1 and organization_count < max_organizations
  returning id; -- no row: 409 ORGANIZATION_LIMIT_REACHED
  ```

  When making it fails after that, the place is given back.

- **OPS-CUST-03d** The number can't go below what the customer already has. The table refuses it.

## Checked with

Better Auth 1.7.32 and Postgres 17.11 (2026-12-24): both ways of creating an owner, the same password again, switching `mustChangePassword` off as the
user, and 20 requests at once for one free place: one got it.
