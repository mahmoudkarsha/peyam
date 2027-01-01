# Account

The super admin's own account.

## Responsibilities

- The second step, the password, and the language and theme of this browser.

Not responsible for: the name and the list of logins. This console's address doesn't serve that part of the API (OPS-01c).

## Public API

| Name                 | Kind   | Purpose                            |
| -------------------- | ------ | ---------------------------------- |
| `loadAccountPage`    | loader | The page, for the router           |
| `loadSecondStepPage` | loader | Where `SECOND_STEP_REQUIRED` leads |

## Business rules

1. Changing a second step that is on asks for the password and a code.
2. A new password ends the other logins.
3. Recovery codes are shown once.
4. The console is reached only with a second step.

## Data

Personal data: None of its own; it shows the name and email that authentication has.

## Dependencies

- authentication, for the user and Better Auth.
