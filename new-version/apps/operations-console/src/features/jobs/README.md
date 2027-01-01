# Jobs

Background work that failed, and trying it again.

## Responsibilities

- The page `/jobs`: the failed jobs of one queue, and a button for each.

Not responsible for: what a job does, and how many wait (overview).

## Public API

| Name           | Kind   | Purpose                  |
| -------------- | ------ | ------------------------ |
| `loadJobsPage` | loader | The page, for the router |

## Business rules

1. A job shows its name and the code of its error only. What it works on isn't shown, because that can be something of a customer.
2. Trying again is asked first: an email or a notification can go out late.

## Data

Server state: the queues, and the failed jobs of the chosen one.

Personal data: None.

## Dependencies

- None.
