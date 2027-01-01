# Registration

Decides who may create an account, and lets super admins invite people while sign-up is closed.

## Responsibilities

- Whether sign-up is open.
- Account invitations.
- Which invitations let somebody in.

Not responsible for: changing the switch ([customers](../../../operations/features/customers/README.md) of `operations`).

## Public API

None.

## Business rules

1. Sign-up has one switch (`registrationEnabled`), which is off in a new installation.
2. While it is on, everybody can sign up.
3. While it is off, only the holder of an account invitation for this address can, by its link.
4. While it is off, it answers every address the same way, whether it has an account or not, and sends strangers no email. A password that is too short is still explained.
5. Accounts that our own server code makes (super admins, new customers) are not asked.
6. Signing up uses up every open account invitation of the address.
7. Only super admins see, make and revoke account invitations (`accountInvitation:read`, `create`, `delete`).
8. An invitation is for one address, kept in lowercase, has the language of its email, and lasts 1 to 90 days, 7 when nothing is said. An address with an account can't be invited (`ACCOUNT_EXISTS`). A new invitation revokes the open ones of the address.
9. The link is emailed and is also in the answer that makes it, once. Only a hash of its token (40 random letters and digits) is stored.
10. Revoking works for an invitation that is neither accepted nor revoked, also an expired one; otherwise `ACCOUNT_INVITATION_NOT_PENDING`. The link stops working, the invitation stays in the list for 30 more days.
11. The list is newest first.
12. Without a login anybody can ask what sign-up offers. With the token of a usable account invitation it names the invited address; otherwise it names none.
13. A new user has the language that the sign-up says, else the one of the browser or phone, else English.
14. Making and revoking an account invitation are written to the audit log (`account-invitation.created`, `account-invitation.revoked`), and so is using one up (`account-invitation.accepted`).
15. Every night a job (`delete-old-account-invitations`) deletes the account invitations that were accepted, revoked or over 30 days ago. Until then they stay in the list.
16. An account alone is no customer. It becomes one with its first organization ([organization-creation](../../../organizations/features/organization-creation/README.md)), which asks here again: while the switch is off, only somebody who used an account invitation may.

## Lifecycle

```mermaid
stateDiagram-v2
  [*] --> PENDING
  PENDING --> ACCEPTED
  PENDING --> REVOKED
  PENDING --> EXPIRED
  EXPIRED --> REVOKED
```

## Data

- `authentication.account_invitations`.

Personal data: the invited email address, to let that person sign up; kept until 30 days after the invitation ended.

## Dependencies

- The login library (`shared/authentication`), which asks these rules before it makes an account.
