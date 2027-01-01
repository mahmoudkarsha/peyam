# Members

Who is in an organization, and as what: owner, admin or member.

## Responsibilities

- The list of members for owners and admins, with a search.
- Changing the handle, the role and the right to make groups.
- Removing somebody, and leaving.
- How a membership begins and ends, for the features that let people in.

Not responsible for: what colleagues see of each other ([member-profiles](../member-profiles/README.md)); invitations, adding somebody with a password and ending logins (`authentication`).

## Public API

| Name                                       | Kind    | Purpose                                                                                                   |
| ------------------------------------------ | ------- | --------------------------------------------------------------------------------------------------------- |
| `Memberships.change`                       | Service | One change of the members, while nobody else changes them                                                 |
| `Memberships.join`, `end`                  | Service | Begins and ends a membership, with its profile. Inside `change`                                           |
| `Memberships.refuseNewcomer`, `hasAddress` | Service | Whether an address may be asked to come                                                                   |
| `Memberships.roleOfCaller`, `findManaged`  | Service | What the caller is now, and somebody whom they may manage                                                 |
| `MemberDirectory`                          | Service | All members, part by part, and the name of the organization: for an export or a notification to everybody |
| `MailReaders`                              | Service | Whom an area writes to, in which language, and the name of the organization. Never shown to anybody       |
| `MemberLeft`                               | Event   | Somebody is no longer in the organization                                                                 |

## Business rules

1. Owners and admins see all members with their addresses, and change and remove them. Members see [profiles](../member-profiles/README.md) only.
2. Only owners make somebody an owner, and change or remove an owner (`FORBIDDEN` for an admin).
3. An organization always has an owner: the last one keeps the role and can't leave (`ORGANIZATION_LAST_OWNER`). Of two owners who demote each other at the same moment, one is refused. A trigger in the database holds the same rule.
4. Nobody removes themselves (`MEMBER_IS_SELF`): they leave. Only the active organization can be left, also while it is suspended.
5. A change counts at the next request. Whoever is removed or left works in no organization then, and their live connections are checked right after the transaction. Their login stays, because it is theirs.
6. The open invitations of somebody who can't invite any more, because they left or are a plain member now, end too.
7. Somebody of another organization is `MEMBER_NOT_FOUND`, before anything else is said about the request.
8. An account is in the organizations of one customer only ([customers](../customers/README.md)). `join` holds this, whoever calls it.
9. Owners and admins always make groups. The right is stored for the day when they become members.
10. `join` is the only way in, and takes a place of the customer's plan first (`PLAN_LIMIT_REACHED`, [subscriptions](../subscriptions/README.md)). When the plan has ended, nobody new comes (`SUBSCRIPTION_ENDED`).
11. When somebody becomes an owner, whether they were added or got the role (nobody is invited as one), every other owner gets an email in their language: an owner sees and changes everything.
12. When members or invitations change, the owners and admins who are online are told which of the two lists it was (`MANAGED_LIST_CHANGED`), and nobody else. The message names no person.

## Data

`members` of the login library. Written to the audit log as `member.role-changed`, `member.changed` (only the names of the fields), `member.removed` and `member.left`.

Personal data: who is in which organization; kept until they leave, or the organization is removed.

## Dependencies

- [customers](../customers/README.md): one customer for each person.
- [member-profiles](../member-profiles/README.md): the profile begins and ends with the membership, and who is online (`Presences`).
