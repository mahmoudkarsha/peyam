# Organizations

The organizations of all customers.

## Responsibilities

- The pages `/organizations` and `/organizations/:id`.
- Suspending an organization, and letting it in again.

Not responsible for: its members, chats, files, settings and recordings. The API has no such endpoint for this console ([ADR 0006](../../../../../docs/adr/0006-recordings-belong-to-the-organization.md)).

## Public API

| Name                    | Kind      | Purpose                             |
| ----------------------- | --------- | ----------------------------------- |
| `loadOrganizationsPage` | loader    | The list, for the router            |
| `loadOrganizationPage`  | loader    | One of them, for the router         |
| `OrganizationAccess`    | component | The button that suspends or lets in |

## Business rules

1. Suspending asks for a reason. Nobody of the organization gets in until it is over, and nothing is deleted.
2. Only numbers say what an organization has.

## Data

Server state: the list, and one organization.

Personal data: None.

## Dependencies

- None.
