# By Hand

Part of [Payments](index.md). Settings: `payments: by-hand` or `both`.

## How it works

You send an invoice, as you do today. When the money is in the bank, you open the [operations console](../operations-console/index.md) and choose the plan and the date
until which it is paid. That is all.

It needs no provider, no card data and no fees. It is also the way to start: the plans and limits are complete, and cards can come later.

```mermaid
sequenceDiagram
  participant customer as Customer
  participant you as You
  participant console as Operations console
  you->>customer: invoice
  customer->>you: bank transfer
  you->>console: Acme: Business, until 31 December 2027
  console->>console: subscription and audit log
```

## PAY-HAND-01 What the console can do

| Function | Details |
|---|---|
| Set the plan and the date | With a note, such as the invoice number |
| Raise a limit | For this customer only (PAY-PLAN-02) |
| List what ends soon | Everything that ends in the next 30 days, and everything that is late |

- **PAY-HAND-01a** The date is always filled in. "Forever" is a date far away that somebody chose on purpose, and not an empty field.
- **PAY-HAND-01b** Extending counts from the old date and not from today. Whoever pays early loses nothing.
- **PAY-HAND-01c** The note has no bank details.

## PAY-HAND-02 Someone is told in time

- **PAY-HAND-02a** 30 and 7 days before the end, you get an email with the customers whose time ends. Without it, nobody sends the next invoice.
- **PAY-HAND-02b** The customer's owners get one 7 days before.
- **PAY-HAND-02c** These emails are only reminders. When they fail, the [date still decides](index.md).

## PAY-HAND-03 Together with cards (`both`)

- **PAY-HAND-03a** Each customer has one of the two at a time: `paid_by` is `hand` or `card`. A message from the provider never changes a subscription with `hand`.
- **PAY-HAND-03b** **From card to hand:** the console first cancels the subscription at the provider, and then sets the plan. Otherwise the customer pays twice.
- **PAY-HAND-03c** **From hand to card:** the console changes `paid_by` to `card` and keeps the date. The customer can then pay by card. With `hand`, the app
  doesn't offer it.

## Checked with

(2026-12-24) *A message from the provider about a customer whose plan was set by hand: nothing changed.* Not checked: the console's pages and the emails.
