# Audit log

Shows an organization what was changed, by whom and when.

## Responsibilities

- Listing the entries of an organization.
- Giving the entries of the whole platform to the operations console.

Not responsible for: writing entries (every feature records its own changes, in `shared/audit`).

## Public API

| Name                             | Kind    | Purpose                                                  |
| -------------------------------- | ------- | -------------------------------------------------------- |
| `AuditLogQueries.listOfPlatform` | Service | Entries of all organizations, for the operations console |

## Business rules

1. Only admins and owners read it (`auditLog:read`), and only their organization's entries.
2. An entry says who (a person or the system), what (`<thing>.<what happened>`, such as `organization.suspended`), about what (kind and ID), details that depend on the action, when, and the address that our proxy saw for the request. An address that the client invents doesn't count. Work without a request has none.
3. A person's entry shows their email address as it is now. After their account is deleted it shows the ID only.
   What was done in the operations console was done by "the platform" (`PLATFORM`): an organization hears neither who it was nor from where, and can't search for it. The console itself shows it.
4. Only changes that happened are written: nothing for reading, and nothing for a request that was refused.
5. Entries can't be changed or deleted by the application, and stay when the organization is deleted.
6. An entry of a change in our own tables is written in the same transaction: both or neither. For a change that the login library makes, it is written right after; when that fails it is logged and the change stands.
7. Entries never hold passwords, secret values, keys, links or email addresses.
8. Listed newest first. `action` finds one whole action, or with only the part before the dot everything about that thing; half a word, a wildcard or anything else finds nothing. `actorId` finds one actor. Both together narrow.

## Data

- `audit_log`, read only.

Personal data: the ID of who did it and their address (IP), to see who changed what; kept without end.

## Dependencies

- The login's `users` table, for the email address of rule 3.
