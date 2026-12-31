# Migration of operations-console

From the part `platform` of `apps/web` to an app of its own, `apps/operations-console`, with Hevseng's console as the example.

## Modules

| Module                      | Old code in `apps/web/src/features/platform/` | Lines | New code in `apps/operations-console/src/features/` | Needs     | Tests pass on the old version | Moved, the same tests pass |
| --------------------------- | --------------------------------------------- | ----- | --------------------------------------------------- | --------- | ----------------------------- | -------------------------- |
| shell, sign in              | –                                             | 0     | `shell`, `authentication`                           | –         | [ ]                           | [ ]                        |
| customers and organizations | `Org*`, `CreateOrgModal`, `DeleteOrgModal`    | 600   | `customers`                                         | shell     | [ ]                           | [ ]                        |
| users                       | `UsersPage`, `UserRow`                        | 380   | `users`                                             | shell     | [ ]                           | [ ]                        |
| overview                    | `OverviewPage`                                | 50    | `overview`                                          | customers | [ ]                           | [ ]                        |

New, after the move: plans and payments, activity, health, settings with the switches and the mail server.

## Good to know

Signing in as a user, and the recordings of an organization, are not moved ([ADR 0006](../adr/0006-recordings-belong-to-the-organization.md)).
