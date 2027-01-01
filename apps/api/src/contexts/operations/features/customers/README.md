# Customers

The companies that pay: making them, their owners and organizations, and the switches.

## Responsibilities

- Making customers, and changing what they may do.
- The first link or password of an owner.
- The switches for login and sign-up, for one customer and for everybody.

Not responsible for: looking into or suspending organizations ([customer-organizations](../customer-organizations/README.md)), people who sign up themselves (`authentication`, `organizations`).

## Public API

None.

## Business rules

1. Seeing, making and changing customers and switches is for super admins (`customer:read/create/update`, `platformSettings:read/update`).
2. A new customer is made with its first organization, the owner's account and the owner's membership. All of it or nothing: a taken address is `ACCOUNT_EXISTS`, a taken slug `ORGANIZATION_SLUG_TAKEN`. The same `Idempotency-Key` of the same super admin gives the same customer for 24 hours.
3. By invitation the owner gets a link by email that works once, for 7 days. With a password, the super admin gives a temporary one of 12 to 128 characters. It is never stored in readable form, mailed or logged, and the owner must change it at the first login.
4. The address counts as vouched for by the new organization until its owner proves it with the link or a password reset ([accounts](../../../authentication/features/accounts/README.md)).
5. The owner is `INVITED` until the first login, then `PASSWORD_CHANGE_REQUIRED` while the temporary password stands, else `ACTIVE`.
6. A new link ends the earlier ones. After the owner has logged in and has their own password it is refused (`CUSTOMER_OWNER_ACTIVE`).
7. A customer has 1 to 1,000 organizations, 1 unless said otherwise. The number can't go below what they have (`CUSTOMER_LIMIT_BELOW_ORGANIZATIONS`). It also counts for the organizations that an owner makes ([organization-creation](../../../organizations/features/organization-creation/README.md)).
8. A switch counts from the next request. Login off: the organizations are closed, sessions come back with it. Registration off: they add nobody. Something works only when both switches, for everybody and for the customer, are on. In a new installation, login is on and sign-up is off. Super admins can always log in.
9. The list is newest first and searches the customer's name and the owner's email. No sign in it is a wildcard.
10. Audit, with values before and after and without names or addresses: `customer.created`, `customer.updated`, `customer.invitation-sent`, `platform-settings.updated`.
11. A new customer begins with the trial of the default plan, or with a plan and a day until which it is paid ([subscriptions](../../../organizations/features/subscriptions/README.md)).
12. Deleting a customer needs its name (`customer:delete`). It closes everything at once, and can be undone for 30 days ([data deletion](../../../organizations/features/data-deletion/README.md)). Meanwhile nothing about it can be changed (`CUSTOMER_DELETED`).

## Data

None of its own: `customers` belongs to `organizations`, the accounts to `authentication`, and `platform_settings` to `shared/operator-settings`.

Personal data: shows the name and address of owners, to give them access; stores nothing.

## Dependencies

- `organizations`: `Customers`, and `OrganizationSuspensions` for what is suspended.
- `authentication`: `AccountDirectory` for the new account, `PlatformAccounts` for the link.
