# Account

The user's own account.

## Responsibilities

- The name, the language, the theme, the password, the second step, and where the user is logged in.

Not responsible for: the login itself (authentication), and other people's accounts (administration).

## Public API

| Name                 | Kind   | Purpose                            |
| -------------------- | ------ | ---------------------------------- |
| `loadAccountPage`    | loader | The page, for the router           |
| `loadSecondStepPage` | loader | Where `SECOND_STEP_REQUIRED` leads |

## Business rules

1. The language is also the one of the user's emails; the theme belongs to the browser.
2. A new password ends the other logins.
3. The second step is on after a code of the authenticator was right. Changing it asks for the password.
4. Recovery codes are shown once.
5. A login that has to have a second step reaches only the page that sets it up, which always offers signing out.

## Data

Server state: the logins (`GET /v1/me/sessions`).

Personal data: the devices and IP addresses of the user's logins, in memory while the page is open.

## Dependencies

- authentication, for the user and Better Auth; `/v1/me/sessions`.
