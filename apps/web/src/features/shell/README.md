# Shell

The frame of the app: the menu and the organization.

## Responsibilities

- The menu, the head with the organization, switching it, and the page for somebody without one.

Not responsible for: the login (authentication), and every page of the menu.

## Public API

| Name                                           | Kind       | Purpose                                        |
| ---------------------------------------------- | ---------- | ---------------------------------------------- |
| `AppMenu`                                      | component  | The menu beside every page                     |
| `RequireOrganization`, `RequireNoOrganization` | components | Make sure that there is an organization to use |
| `loadNoOrganizationPage`                       | loader     | The page for somebody without one              |

## Business rules

1. The menu shows only what the role may open: recordings for owners (ADR 0006), administration for owners and admins.
2. The switcher is only there for somebody with two or more organizations.
3. One organization is active, for all tabs. After a switch, nothing of the one before stays loaded.

## Data

Personal data: None.

## Dependencies

- authentication, for the user and Better Auth's `set-active`.
