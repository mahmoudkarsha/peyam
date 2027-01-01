# Overview

The platform in numbers, and whether its background work runs.

## Responsibilities

- The page `/`.

Not responsible for: trying a failed job again (jobs).

## Public API

| Name               | Kind   | Purpose                  |
| ------------------ | ------ | ------------------------ |
| `loadOverviewPage` | loader | The page, for the router |

## Business rules

1. Only totals over the whole platform, never of one person or conversation.
2. Without Redis the numbers of the queues are missing, and the page says so.

## Data

Server state: the overview.

Personal data: None.

## Dependencies

- None.
