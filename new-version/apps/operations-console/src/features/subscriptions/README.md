# Subscriptions

The plan of each customer.

## Responsibilities

- The page `/subscriptions`, and the card on the page of a customer: plan, end, state, usage, and the change of them.

## Public API

| Name                      | Kind      | Purpose                       |
| ------------------------- | --------- | ----------------------------- |
| `loadSubscriptionsPage`   | loader    | The page, for the router      |
| `CustomerPlanCard`        | component | The plan of one customer      |
| `useCustomerSubscription` | hook      | It, for who records a payment |

## Business rules

1. Only what was changed is sent.
2. The platform sees numbers of usage only, never what is stored.
3. Nothing of a deleted customer is changed.

## Data

Server state: the subscriptions.

Personal data: the names of customers.

## Dependencies

- plans, for what can be chosen.
