# Open logins

Says which logins still count, for the areas that keep something for a login: the devices that get notifications.

## Responsibilities

- Which logins may hear of an organization now, and in which language.
- Which logins are over, so that what belongs to them can be deleted.

Not responsible for: ending a login ([profile](../profile/README.md), [member-sessions](../member-sessions/README.md), [platform-accounts](../platform-accounts/README.md)), and live connections, which `shared/live` checks itself.

## Public API

| Name                                          | Kind    | Purpose                                                              |
| --------------------------------------------- | ------- | -------------------------------------------------------------------- |
| `OpenLogins.reaching(organizationId, logins)` | Service | Those whose person may be in the organization now, with the language |
| `OpenLogins.endedAmong(logins)`               | Service | Those that are over for good                                         |

## Business rules

1. `reaching` asks the same as the guards of a request: the session is there and not over, the person isn't blocked, is a member, is no super admin and has a password of their own, the organization isn't suspended or deleted, and the login is on for everybody and for the customer.
2. Only the active organization doesn't count: somebody who is in two hears of both.
3. `endedAmong` names a login when its session is gone or over, when the person is blocked, and when they are in no organization any more. A suspended organization ends no login: it can come back.

## Data

None of its own. It reads `users`, `sessions`, `members`, `organizations`, `customers` and `platform_settings`, and returns only IDs and the language.

Personal data: none of its own.

## Dependencies

- `shared/authentication`: whether an organization is suspended.
