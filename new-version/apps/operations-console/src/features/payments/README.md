# Payments

Payments that are recorded by hand.

## Responsibilities

- The page `/payments`, and on the page of a customer recording one and taking the newest back.

## Public API

| Name                   | Kind      | Purpose                      |
| ---------------------- | --------- | ---------------------------- |
| `loadPaymentsPage`     | loader    | The page, for the router     |
| `CustomerPaymentsCard` | component | The payments of one customer |

## Business rules

1. A payment is sent with an Idempotency-Key, so that it counts once.
2. Only the newest payment of a customer is taken back, after asking; it stays in the list.
3. Amounts are whole numbers of the smallest unit.

## Data

Server state: the payments.

Personal data: names of customers and of who recorded it.

## Dependencies

- plans, for what was paid for.
