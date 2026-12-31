# Shell

The frame of the console: the menu and the start page.

## Responsibilities

- The menu with every page of the console, and the start page, which is empty until the platform's numbers are there.

Not responsible for: the login (authentication), and the pages of the menu.

## Public API

| Name               | Kind      | Purpose                    |
| ------------------ | --------- | -------------------------- |
| `AppMenu`          | component | The menu beside every page |
| `loadOverviewPage` | loader    | The start page             |

## Business rules

1. The menu shows only pages that exist: `isBuilt` in `domain/navigation.ts`.

## Data

Personal data: None.

## Dependencies

None.
