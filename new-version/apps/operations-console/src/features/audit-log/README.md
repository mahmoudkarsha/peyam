# Audit log

Who changed what on the platform.

## Responsibilities

- The page `/audit-log`: a list, the newest first, with a filter by the name of the action.

Not responsible for: writing an entry. The API does that with every change.

## Public API

| Name               | Kind   | Purpose                  |
| ------------------ | ------ | ------------------------ |
| `loadAuditLogPage` | loader | The page, for the router |

## Business rules

1. Read only: an entry can be neither changed nor deleted here.
2. Only entries of the platform. What happens inside an organization is in its own log, which this console never shows.

## Data

Server state: the entries.

Personal data: shown, never stored in the browser: the email of who did it, and the address that they did it from.

## Dependencies

- None.
