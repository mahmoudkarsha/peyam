# Plans

What a customer can have.

## Responsibilities

- The page `/plans`: list, make, change, retire, bring back, delete, and the plan of new customers.

## Public API

| Name            | Kind   | Purpose                   |
| --------------- | ------ | ------------------------- |
| `loadPlansPage` | loader | The page, for the router  |
| `usePlans`      | hook   | The plans, to choose from |

## Business rules

1. A change says before it is saved how many customers it counts for, and what it takes from them.
2. A plan that a customer has or had is retired, not deleted.
3. A price is shown only: money is a whole number of the smallest unit, never a float.

## Data

Server state: the plans.

Personal data: None.

## Dependencies

- None.
