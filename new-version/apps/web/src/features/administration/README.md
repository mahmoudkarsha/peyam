# Administration

The members, invitations and settings of an organization, for its owners and admins.

## Responsibilities

- `/administration`: the numbers of the organization.
- `/administration/members`: list, search, role, handle, right to make groups, sign out one or all, remove, add with a
  temporary password or by invitation.
- `/administration/invitations`: open invitations, send again, revoke.
- `/administration/settings`: calls, video, group calls, screens, one device, largest upload, recording, export, and
  deleting the organization.
- `/administration/audit-log`: who changed what.

## Public API

The loaders of the pages, and of the tabs around them, for the router. `OtherOwnersNotice`, for the frame of every page.

## Business rules

1. Only owners change an owner, make one, change the settings, switch recording on and export the data.
2. A temporary password is made in the browser, shown once and kept nowhere.
3. Switching recording on, and a shorter time of keeping, ask first. The second deletes recordings.
4. An owner who just replaced a password that somebody else made is told who is an owner too, once. Nothing is shown when they are the only one.
5. Deleting the organization needs `organization:delete` and its typed name, also while it is read-only. Nobody gets in
   from then on, and everything is erased after 30 days.

## Data

`getOrganizationOverview` and `exportOrganization` are in the contract but not built in the API yet.

Personal data: names and email addresses of members, shown and never stored.

## Dependencies

`authentication` for who is logged in and what they may do.
