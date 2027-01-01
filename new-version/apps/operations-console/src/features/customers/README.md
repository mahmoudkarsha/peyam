# Customers

Who uses the platform, and what they may do.

## Responsibilities

- The pages `/customers`, `/customers/new` and `/customers/:id`.
- A new customer with its owner: by an invitation, or with a temporary password.
- Logging in and adding accounts for one customer, and how many organizations it may have.
- Deleting a customer, and bringing it back.

Not responsible for: plans (plans, subscriptions) and money (payments). Their cards are only shown here.

## Public API

| Name                  | Kind   | Purpose                     |
| --------------------- | ------ | --------------------------- |
| `loadCustomersPage`   | loader | The list, for the router    |
| `loadNewCustomerPage` | loader | The form, for the router    |
| `loadCustomerPage`    | loader | One of them, for the router |

## Business rules

1. A temporary password is made in the browser from secure random numbers, and shown once. Its owner must change it at the first login.
2. Deleting asks for the name of the customer. It closes at once, can be undone for 30 days, and is erased after that.
3. A deleted customer can only be brought back: nothing else of it can be changed.

## Data

Server state: the list, and one customer.

Personal data: shown, never stored in the browser: the name and email of the owner.

## Dependencies

- organizations, subscriptions and payments, for their parts of the page.
