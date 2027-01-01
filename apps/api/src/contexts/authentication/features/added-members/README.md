# Added members

Adds people who get no email to an organization: with an account, and a temporary password.

## Responsibilities

- Making the account and the membership of somebody new, together.

Not responsible for: inviting somebody who has an account ([organization-invitations](../organization-invitations/README.md)), and changing the password at the first login ([profile](../profile/README.md)).

## Public API

None.

## Business rules

1. Owners and admins add people. Only owners add owners.
2. Whoever adds somebody chooses a temporary password and tells them. It is in no answer, email or log. Until they have chosen their own, everything else is refused with `PASSWORD_CHANGE_REQUIRED`.
3. Only addresses without an account are added (`ACCOUNT_EXISTS`): somebody who has one is invited, and says yes themselves. A person of another customer is refused (`ACCOUNT_IN_OTHER_CUSTOMER`), and one of this organization too (`MEMBER_EXISTS`).
4. The address isn't proven: only the organization vouches for it ([accounts](../accounts/README.md)).
5. Nobody is added while a super admin has switched registration off for the customer.
6. The account has the language of whoever adds it, until the person chooses another one.
7. An organization adds at most 30 people in a minute, because each password takes the server a moment.
8. The same `Idempotency-Key` gives the same member for 24 hours.
9. After 10 refusals because of an account in an hour for a person, or 20 for an organization, adding and inviting wait (`RATE_LIMITED`), for every address: otherwise somebody could find out who uses this platform ([address-refusals.ts](../../shared/address-refusals.ts)).

## Data

None of its own. Written to the audit log of the organization as `member.added`, without the address.

Personal data: none of its own.

## Dependencies

- `organizations`: who may add whom, and the membership.
- [accounts](../accounts/README.md): the account.
