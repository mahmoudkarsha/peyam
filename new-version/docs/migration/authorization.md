# Migration of authorization

New: the roles and permissions of members and super admins.

## Modules

| Module        | Old code                                                          | New code                 | Needs | Tests pass on the old version | Moved, the same tests pass |
| ------------- | ----------------------------------------------------------------- | ------------------------ | ----- | ----------------------------- | -------------------------- |
| authorization | organization and member roles in `apps/server/src/auth/access.ts` | `packages/authorization` | –     | [ ]                           | [ ]                        |

## Good to know

The apps that use it prove that it works: it has no users of its own.
