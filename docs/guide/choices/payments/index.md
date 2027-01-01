# Payments

**Choice, per project with [multitenancy](../multitenancy/index.md).** How the customers pay us for using the product. Setting: `payments:` in
[`project.yml`](../../project-file.md). Default: `none`.

It isn't about a shop whose visitors buy something. That is a feature of the product itself.

## How it works

Four things are easy to mix up. They are kept apart, because they change for different reasons:

| Thing | Answers | Where it is |
|---|---|---|
| **Plan** | What does "Business" include? | A file in the code |
| **Subscription** | Which plan does Acme have, and until when is it paid? | One row per customer in our database |
| **Limit** | May Acme add one more user? | The plan, and a counter in our database |
| **Payment** | Did the money arrive? | Your bank, or the payment provider |

The product only ever asks the subscription. It doesn't know how the money came. So the rest of the code is the same for every option, and
changing the option later doesn't touch it.

```mermaid
flowchart LR
  hand["By hand:<br/>you, in the operations console"] --> subscription
  card["By card:<br/>a message from the provider"] --> subscription
  subscription[("subscription<br/>plan, paid until")] --> guard["Every request:<br/>full, reminder or read-only?"]
  subscription --> limits["Every new user, invoice, …:<br/>is there room?"]
```

### The options

| `payments:` | Who sets the plan | Choose it when |
|---|---|---|
| `none` | Nobody: there are no plans | It is free, or a contract covers everything |
| [`by-hand`](by-hand.md) | You, after an invoice or a bank transfer | Few customers, or no online payments yet |
| `by-card` | The customer, on the payment provider's page | Customers sign up and pay by themselves |
| `both` | Each customer has one of the two | Small ones pay by card, large ones by invoice |

`by-hand` and `both` need the [operations console](../operations-console/index.md).

This guide doesn't choose the company that takes the cards. By card says what it has to offer, and where its part of the code ends.

## PAY-01 The customer has the subscription

- **PAY-01a** There is one subscription per customer, for all its organizations together. Not per organization, and not per user.
- **PAY-01b** The code is in the feature `subscriptions`, in the backend that has the login, next to [`customers`](../operations-console/tables.md). With a login service, that is
  `apps/authentication`, and the other backends learn the plan from the token (AUTHN-SVC-07).

```sql
create table subscriptions (
  customer_id uuid primary key references customers (id),
  plan text not null,
  paid_by text not null check (paid_by in ('trial', 'hand', 'card')),
  paid_until timestamptz not null,
  is_cancelled boolean not null default false,
  extra_limits jsonb not null default '{}',     -- what this customer has more than the plan
  provider_subscription_id text unique,         -- only when paid by card
  updated_at timestamptz not null default now()
);

create table usages (
  customer_id uuid not null references customers (id),
  name text not null,                           -- 'users', 'invoices'
  period text not null,                         -- '2026-12', or 'total' for what exists now
  used integer not null check (used >= 0),
  primary key (customer_id, name, period)
);
```

- **PAY-01c** Both tables describe customers and hold none of their data. They have no row-level security, and are exceptions in the test of
  [TENANT-SHARED-04](../multitenancy/shared-tables.md).

## PAY-02 The date decides, not a job

What a customer may do is worked out on every request, from `paid_until`:

```ts
const GRACE_DAYS = 14;
const DAY = 86_400_000;

interface Subscription {
  readonly paidBy: "trial" | "hand" | "card";
  readonly paidUntil: Date;
  readonly isCancelled: boolean;
}

/** What a customer may do today. Worked out from the date, so no job has to switch anything off. */
export function accessOf({ paidBy, paidUntil, isCancelled }: Subscription, now: Date): "full" | "reminder" | "read-only" {
  if (now <= paidUntil) return "full";
  // Whoever cancelled or only tried it out isn't late with a payment.
  const hasGrace = paidBy !== "trial" && !isCancelled;
  return hasGrace && now.getTime() <= paidUntil.getTime() + GRACE_DAYS * DAY ? "reminder" : "read-only";
}
```

| | Until it is paid | The next 14 days | After that |
|---|---|---|---|
| Didn't pay | Everything | Everything, with a reminder | Read-only |
| Cancelled, or the trial ended | Everything | Read-only | Read-only |

- **PAY-02a** No nightly job switches customers off. A job that fails one night would give, or take away, what was paid for.
- **PAY-02b** `GRACE_DAYS` is 14 by default. A project may change it.
- **PAY-02c** The reminder is for the people who can do something about it: the organization's owners and administrators.

## PAY-03 Read-only, and never deleted

- **PAY-03a** Read-only means that people can log in, look at everything and export it. Changes are refused with `403` and `SUBSCRIPTION_ENDED`.
- **PAY-03b** The check is in the guard, after the [switches](../operations-console/switches.md). What always works: logging out, paying, exporting and deleting
  one's own data.
- **PAY-03c** Not paying never deletes anything. Deleting follows [TENANT-07](../multitenancy/index.md), after a person decided it.

## PAY-04 The trial

- **PAY-04a** A trial is a subscription with `paid_by = 'trial'`, 14 days by default, without a card.
- **PAY-04b** There is one per customer. A row in `subscriptions` means that they had it.

## PAY-05 Money

- **PAY-05a** Amounts are whole numbers in the smallest unit, with the currency: `1999` and `EUR` ([DATA-NAME-02](../../rules/data/naming.md)). Never a number
  with decimals.
- **PAY-05b** Every change of a plan, a limit or `paid_until` is in the [audit log](../operations-console/tables.md): who or what changed it, and from what to what.
- **PAY-05c** Taxes, invoices and how long they must be kept depend on the country. Ask an accountant before the first customer pays.

## Enforcement

| Check | Where |
|---|---|
| The option fits the project | `guide check` (PAY-01) |
| Limits under many requests at once | An integration test ([PAY-PLAN-03](plans-and-limits.md)) |
| The provider's name is only in its adapter | Review (PAY-CARD-02) |

## Checked with

(2026-12-24) *Each case in the table of PAY-02: on the last day, and 1, 14 and 15 days later.*
