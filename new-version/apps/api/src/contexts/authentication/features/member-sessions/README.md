# Member sessions

Signs members out, and lets them have one device at a time where their organization says so.

## Responsibilities

- Ending every login of one member, or of all others.
- The setting `singleDevice` of an organization.

Not responsible for: the own logins ([profile](../profile/README.md)), and ending open live connections and calls: whoever has those listens to `SessionsEnded`.

## Public API

| Name            | Kind  | Purpose                                                    |
| --------------- | ----- | ---------------------------------------------------------- |
| `SessionsEnded` | Event | These people were signed out, why, and which login goes on |

## Business rules

1. Owners and admins sign a member out on every device, at the very next request. An admin can't do it to an owner.
2. Signing everybody out ends the logins of all other members, also of owners. All devices of whoever does it stay.
3. With `singleDevice`, entering the organization on a new device ends the other logins of that person, and the open live connections of those hear why at once. Of two at the same moment one stays.
4. Nobody is signed out when `singleDevice` is switched on: it counts for the next login.
5. A login belongs to a person and not to an organization. Whoever is in two organizations of the customer is signed out of both.

## Data

`sessions` of the login library. Written to the audit log as `member.signed-out` and `organization.members-signed-out` (only how many).

Personal data: none of its own.

## Dependencies

- `organizations`: whom the caller may manage, and the setting.
