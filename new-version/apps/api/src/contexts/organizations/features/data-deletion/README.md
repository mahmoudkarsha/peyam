# Data deletion

Switches an organization off when its owner deletes it, removes it 30 days later, and then removes what the areas still keep of it.

## Responsibilities

- Deleting an organization: at once for everybody who uses it, and 30 days later for its data.
- Deleting a customer with all of its organizations, and bringing it back within 30 days.
- Asking every area to delete its data of a removed organization, until nothing is left.

Not responsible for: the data itself. Each area deletes its own.

## Public API

| Name                  | Kind    | Purpose                                                              |
| --------------------- | ------- | -------------------------------------------------------------------- |
| `DataOwners`          | Service | An area says how its data is removed after a deletion                |
| `CustomerDeletion`    | Service | Deletes a customer, and brings it back. For the operations console   |
| `PeopleLeftBehind`    | Event   | The people of a customer that is erased: their accounts can go       |
| `OrganizationDeleted` | Event   | An organization is gone for good, 30 days after its owner deleted it |

`DELETE /v1/organizations/{organizationId}` deletes the active organization (`deleteOrganization`).

## Business rules

1. Only an owner deletes an organization (`organization:delete`). Their role is read again with the organization locked. A suspended organization can't be deleted.
2. That switches it off (`organizations.deleted_at`), in one transaction. From then on its members have no access and don't see it, open invitations are cancelled, and its running work is told to stop. Its rows stay.
3. It is removed 30 days later (TENANT-07b), and the customer may have one more organization again. Until then it keeps its place and its slug.
4. Until the removal an operator can undo it, with [a command](../../../../../README.md#commands-for-an-operator). Neither state changes the other: undoing a deletion lifts no suspension, and lifting a suspension undoes no deletion. A suspended organization isn't removed until the suspension is lifted.
5. Stored data of a removed organization goes at least 15 minutes after that, so that what was still running has stopped writing. An area can say that its data may go at once.
6. The audit log stays.
7. A removal that fails or is stopped goes on at the next pass, every minute. One failing removal stops no other. A request is done when a pass finds nothing.
8. An organization that exists is never emptied: a request for it is closed with a note.
9. A pass works in small steps, oldest first: 200 rows of a table at a time, at most one minute for one organization.
10. **A customer** is deleted by a super admin who types its name. All of its organizations are switched off in one transaction, and everybody in them is signed out, except super admins.
11. Within 30 days it can be brought back. An organization that its owner had deleted before stays deleted with its own day, and one that was suspended stays suspended.
12. After 30 days its organizations are removed like any other, also suspended ones. Then the customer goes with its subscription. Accounts of its people go too, except of a super admin and of somebody who is in another organization by then.
13. Its payments stay, with the name of the customer and nobody else's. How long the law wants them is for the owner of the platform to decide.
14. The command of rule 4 can't bring back one organization of a deleted customer.

## Data

- `public.organizations.deleted_at`: since when an organization is switched off. Its own rows wait there for the removal.
- `public.customers.deleted_at`: since when a customer is deleted. `public.organizations.deleted_with_customer` marks what was closed with it, and comes back with it.
- `organizations.deletions`: what was deleted, and whether its data is gone. The rows stay.

A worker that takes a request has it for five minutes (`claim_expires_at`) and extends that while it works, so two workers never do the same. After a crash, the next one goes on.

Organizations that wait for their removal: `select id, deleted_at from organizations where deleted_at is not null order by deleted_at`. One whose day was more than a day ago is in the log every hour: its removal fails, or it is suspended.

Open requests, for the operators: `select * from organizations.deletions where completed_at is null order by requested_at`. `last_error` says which owner failed. One that is open for more than a day is in the log every hour.

Personal data: none; only IDs.

## Dependencies

- [organization-standing](../organization-standing/README.md): whether the organization is suspended.
- Every area that stores data of an organization adds itself to `DataOwners`. [Who deletes what](../../../../../docs/architecture.md#who-deletes-what) has the list.
- Others ask `OrganizationSuspensions.get` or the standing of the guard before they start something: both refuse an organization that is switched off, as they refuse a suspended one. `shared/authentication` leaves it out of what it knows of members.
- Publishes `OrganizationSuspended` when it switches one off, because the same work has to stop, and `OrganizationDeleted` when it is removed.
