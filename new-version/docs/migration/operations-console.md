# Migration of operations-console

From the part `platform` of `apps/web` to an app of its own, `apps/operations-console`, with Hevseng's console as the example.

## Modules

| Module                      | Old code in `apps/web/src/features/platform/` | Lines | New code in `apps/operations-console/src/features/` | Needs     | Tests pass on the old version | Moved, the same tests pass |
| --------------------------- | --------------------------------------------- | ----- | --------------------------------------------------- | --------- | ----------------------------- | -------------------------- |
| shell, sign in              | –                                             | 0     | `shell`, `authentication`                           | –         | [ ]                           | [ ]                        |
| customers and organizations | `Org*`, `CreateOrgModal`, `DeleteOrgModal`    | 600   | `customers`                                         | shell     | [ ]                           | [ ]                        |
| users                       | `UsersPage`, `UserRow`                        | 380   | `users`                                             | shell     | [ ]                           | [ ]                        |
| overview                    | `OverviewPage`                                | 50    | `overview`                                          | customers | [ ]                           | [ ]                        |

New, without a part of the old version, so with tests of their own only: `plans`, `subscriptions`, `payments`, `organizations`, `invitations`, `settings`, `mail`, `jobs`, `audit-log`, and the second step in `account`.

## Good to know

The boxes of the table stay empty: the browser tests of the old web app click through its own pages, and the console is a new app, so no test runs on both versions. What the apps ask of the server is in `e2e/same-as-before/`. What people see and can do was compared by reading both versions on 2027-01-01, and each app has tests of its own, and those in `e2e/` with the real containers.

Signing in as a user, and the recordings of an organization, are not moved ([ADR 0006](../adr/0006-recordings-belong-to-the-organization.md)).
