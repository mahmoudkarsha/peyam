# Shell

The frame of the console: the menu and the start page.

## Responsibilities

- The menu with every page of the console.

Not responsible for: the login (authentication), and the pages of the menu.

## Public API

| Name      | Kind      | Purpose                    |
| --------- | --------- | -------------------------- |
| `AppMenu` | component | The menu beside every page |

## Business rules

1. The menu shows only pages that exist: `isBuilt` in `domain/navigation.ts`.

## Data

Personal data: None.

## Dependencies

None.
