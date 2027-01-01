# Users

Every account of the platform, by name and email.

## Responsibilities

- The page `/users`: a list with a search.
- Blocking an account, letting it in again, and signing it out everywhere.

Not responsible for: the role somebody has in an organization, and anything that they wrote.

## Public API

| Name            | Kind   | Purpose                  |
| --------------- | ------ | ------------------------ |
| `loadUsersPage` | loader | The page, for the router |

## Business rules

1. Nobody can sign in as somebody else: that function of the old version is gone.
2. Nobody blocks their own account.
3. A block can have a reason, and a number of days after which it ends.

## Data

Server state: the accounts of the shown page.

Personal data: shown, never stored in the browser: names, emails and when somebody was blocked.

## Dependencies

- authentication, for who is signed in.
