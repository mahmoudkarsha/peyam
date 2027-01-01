# Recordings

The recorded calls of an organization. Only an empty page stands.

## Responsibilities

- The page `/recordings`.

## Public API

| Name                 | Kind   | Purpose                  |
| -------------------- | ------ | ------------------------ |
| `loadRecordingsPage` | loader | The page, for the router |

## Business rules

1. Who sees it: Only owners (ADR 0006), also not an admin. The router asks with `RequirePermission` where it isn't everybody.

## Data

None yet.

Personal data: None.

## Dependencies

None yet.
