# Platform accounts

The accounts of everybody, for the operations console: who there is, who is banned, and a way back in.

## Responsibilities

- Finding and counting accounts, and the super admins among them.
- Banning somebody, and lifting it.
- Signing somebody out on all devices.
- The link with which a new owner chooses the first password.

Not responsible for: whether a super admin asks and may, and the audit log (`operations`); the own account ([profile](../profile/README.md)); making accounts ([accounts](../accounts/README.md)).

## Public API

| Name                                     | Kind    | Purpose                                                             |
| ---------------------------------------- | ------- | ------------------------------------------------------------------- |
| `PlatformAccounts.list`, `find`, `count` | Service | Accounts as a super admin sees them                                 |
| `PlatformAccounts.superAdmins`           | Service | Who hears of a change of the platform                               |
| `PlatformAccounts.holdSuperAdmin`        | Service | Whether a super admin still counts, until the transaction ends      |
| `PlatformAccounts.ban`, `unban`          | Service | Out everywhere, and in again                                        |
| `PlatformAccounts.endSessions`           | Service | Signs somebody out, and once more after a ban                       |
| `PlatformAccounts.endSessionsOf`         | Service | Signs out everybody of a customer that is deleted                   |
| `PlatformAccounts.sendPasswordLink`      | Service | The email for a new owner                                           |
| `AccountBlocked`                         | Event   | Somebody was banned: what works for them in the other areas is over |

## Business rules

1. Each call joins the transaction of the caller, so that a change and its entry in the audit log are saved together.
2. A ban ends all sessions. It counts until its end, or for good without one.
3. The super admins are held in the order of their IDs. Of two who ban each other at the same moment, only the first gets through.
4. The link for the first password works once and for 7 days. A new one ends the earlier ones.
5. A link is only in the email. The job that sends it deletes what the outbox kept of it.
6. The list is newest first. The search is for a part of the address, and no sign in it is a wildcard.

## Data

`users`, `sessions` and `verifications` of the login library, and `users.first_login_at`: when somebody logged in for the first time.

Personal data: why somebody was banned, to be able to explain it; kept until the ban is lifted or the account is deleted.

## Dependencies

- `shared/authentication`: the link that works once.
- `shared/email`, `shared/messaging`: the emails, as jobs.
