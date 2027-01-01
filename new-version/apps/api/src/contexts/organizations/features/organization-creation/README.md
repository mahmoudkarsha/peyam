# Organization creation

Makes a further organization for an owner, or the first one for somebody who signed up.

## Responsibilities

- Creating an organization with its owner, within the number that the customer may have.
- Making the customer of somebody who signed up and has none.

Not responsible for: customers that a super admin makes ([customers](../customers/README.md)), and choosing the active organization (the login library).

## Public API

No other feature uses it. `POST /v1/organizations` is `createOrganization` of the contract.

## Business rules

1. Only an owner makes a further one. A member of an organization who isn't its owner is refused, also when they have chosen none: nobody belongs to two customers ([customers](../customers/README.md) holds it, also against an invitation that is accepted at the same moment).
2. A customer has as many organizations as a super admin says, one at first. A deleted one counts until its data is removed (`ORGANIZATION_LIMIT_REACHED` says until when).
3. Whoever owns a suspended organization makes no other one.
4. A super admin is limited by none of this, and raises the customer's number with it.
5. The same `Idempotency-Key` of the same person gives the same organization for 24 hours. Requests at the same moment wait for each other.
6. A slug belongs to one organization of the platform (`ORGANIZATION_SLUG_TAKEN`).
7. The new organization isn't the active one until the app chooses it.
8. Somebody without a customer becomes one: customer, trial of the default plan, organization and owner are made together. Only while signing up is allowed, or when a super admin invited them (`REGISTRATION_DISABLED`), and only with a proven address.
9. Somebody whose customer is deleted makes none during the 30 days.

## Data

`customers`, `organizations` and `members` of the login library. Written to the audit log of the new organization as `organization.created`.

Personal data: the name of whoever signed up becomes the name of their customer.

## Dependencies

- [customers](../customers/README.md): one customer for each person.
- [member-profiles](../member-profiles/README.md): the profile of the owner.
- [organization-standing](../organization-standing/README.md): whether one that they own is suspended.
