# Email

The mail server of the platform.

## Responsibilities

- The page `/mail`: the server that counts now, a form for another one, a test email, and going back to the one of the settings of the server.

Not responsible for: the texts of the emails.

## Public API

| Name           | Kind   | Purpose                  |
| -------------- | ------ | ------------------------ |
| `loadMailPage` | loader | The page, for the router |

## Business rules

1. Every change, and the test too, asks for the password and a code of the second step. A code works once, so its field is emptied after each try.
2. The stored password is never shown. An empty field keeps it.
3. A failed test says in plain words what was wrong (`domain/mail-failure.ts`), not what the mail server answered.

## Data

Server state: the settings, without the password.

Personal data: the address of the sender, shown and never stored in the browser. Form values are dropped after they were sent.

## Dependencies

- None.
