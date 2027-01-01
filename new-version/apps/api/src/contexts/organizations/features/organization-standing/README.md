# Organization standing

Whether an organization may be used: a super admin can suspend it, and its owner can delete it.

## Responsibilities

- Suspending an organization, and lifting that.
- Telling the guard of every request, and other areas, whether an organization may be used.

Not responsible for: deleting an organization ([data-deletion](../data-deletion/README.md)).

## Public API

| Name                                           | Kind    | Purpose                                                         |
| ---------------------------------------------- | ------- | --------------------------------------------------------------- |
| `OrganizationSuspensions.suspend`, `unsuspend` | Service | For the operations console                                      |
| `OrganizationSuspensions.get`, `suspensionOf`  | Service | Whether it is suspended or deleted, since when and why          |
| `OrganizationSuspended`                        | Event   | Its work has to stop: it was suspended, or its owner deleted it |

## Business rules

1. A suspended organization is refused for its members, with `403 ORGANIZATION_SUSPENDED`, except where an endpoint is marked with `@AllowWhenSuspended()`.
2. A suspension has a reason. Suspending again replaces it.
3. Suspending and lifting are written to the audit log (`organization.suspended`, `organization.unsuspended`). Lifting what isn't suspended does nothing.
4. A deleted organization counts as suspended everywhere, with the day on which its data goes. Lifting a suspension undoes no deletion.
5. The organizations of a deleted customer are deleted with it, and open again with it.
6. An organization without a row isn't suspended.

## Data

- `organizations.organization_standings`, at most one row for an organization.
- The standing is remembered in Redis for 10 seconds, so that not every request asks the database. A change forgets it.

Personal data: none.

## Dependencies

- `shared/authentication`, whose guard asks for the standing.
