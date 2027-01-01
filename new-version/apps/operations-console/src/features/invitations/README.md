# Account invitations

Letting a new person in who has no customer yet.

## Responsibilities

- The page `/invitations`: the open invitations, a new one, and revoking one.

Not responsible for: the first owner of a new customer (customers), and the members of an organization (its owner does that in the web app).

## Public API

| Name                  | Kind   | Purpose                  |
| --------------------- | ------ | ------------------------ |
| `loadInvitationsPage` | loader | The page, for the router |

## Business rules

1. The link is only in the email. This console never shows it.
2. A revoked link works no more.

## Data

Server state: the open invitations.

Personal data: shown, never stored in the browser: the invited addresses.

## Dependencies

- None.
