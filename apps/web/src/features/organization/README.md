# Organization

What every member sees of the organization that they work in: the way out of it, and the notice about recording.

## Responsibilities

- The page `/organization`: the name, the own role, leaving the organization.
- The notice that calls are recorded, or no longer are, over every page until the member confirms it.

## Public API

| Name                   | Kind      | Purpose                               |
| ---------------------- | --------- | ------------------------------------- |
| `loadOrganizationPage` | loader    | The page, for the router              |
| `RecordingNotice`      | component | The notice, for the layout of the app |

## Business rules

1. Every member sees the page and the notice. The only owner can't leave: the API refuses, and the page says why.
2. The notice closes only with its button (ADR 0006).

## Data

The notice is asked again when the tab is looked at, and every five minutes.

Personal data: None.

## Dependencies

`authentication` for who is logged in.
