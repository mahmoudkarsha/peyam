# Organization invitations

Lets owners and admins invite people into their organization by email.

## Responsibilities

- Inviting, sending again and revoking.
- What the holder of a link sees, and joining with it: with the own account, or with a new one.

Not responsible for: invitations to create an account without an organization ([registration](../registration/README.md)), and the membership itself (`organizations`).

## Public API

None.

## Business rules

1. Owners and admins invite, as `ADMIN` or `MEMBER`. Nobody is invited as an owner.
2. An invitation is for one address, works once, and for 7 days. Its link holds 256 random bits, of which only a hash is stored. The link is only in the email: whoever has it reads that mailbox.
3. Sending it again makes a new link for 7 more days, also when the time was over. The old one stops working.
4. A new invitation of the same address to the same organization revokes the one before.
5. The secret is sent in the body and never in an address, so that it is in no log.
6. **One address belongs to one customer.** Whoever is in an organization of another customer can't be invited (`ACCOUNT_IN_OTHER_CUSTOMER`). An invitation doesn't reserve an address: of two customers who invite the same person, the one whose invitation is accepted first has them, and the other link is refused. Also when both are accepted at the same moment.
7. Accepting needs a login with the invited address (`ORGANIZATION_INVITATION_FOR_OTHER_ADDRESS`). Whoever has no account makes one with the link, also while sign-up is closed for everybody, but not while it is closed for this customer. The address is proven by the link.
8. Nobody joins a suspended or deleted organization.
9. Whoever joined in another way in the meantime keeps the role that they have, and the invitation is used up.
10. An organization sends at most 100 of these emails in an hour. An address of a computer makes at most 5 accounts in a minute.
11. The same `Idempotency-Key` gives the same invitation for 24 hours.
12. Every night a job (`delete-old-organization-invitations`) deletes those that ended 30 days ago.
13. Nothing that the inviter wrote is in the subject of the email. The names in its text can hold no link.
14. After 10 refusals because of an account in an hour for a person, or 20 for an organization, adding and inviting wait (`RATE_LIMITED`), for every address: otherwise somebody could find out who uses this platform ([address-refusals.ts](../../shared/address-refusals.ts)).

## Lifecycle

```mermaid
stateDiagram-v2
  [*] --> PENDING
  PENDING --> ACCEPTED
  PENDING --> REVOKED
  PENDING --> EXPIRED
  EXPIRED --> PENDING: sent again
  EXPIRED --> REVOKED
```

## Data

`invitations` of the login library, whose own addresses for it stay closed. Written to the audit log of the organization as `invitation.created`, `invitation.renewed`, `invitation.revoked` and `invitation.accepted`, without the address.

Personal data: the invited address, to let that person in; kept until 30 days after the invitation ended.

## Dependencies

- `organizations`: who may invite, who is in, and making the membership.
- [accounts](../accounts/README.md): the account of somebody who has none.
