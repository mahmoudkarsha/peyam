# Plans and Limits

Part of [Payments](index.md). The same for every option except `none`.

## How it works

A plan is a promise: these features, and this much of each. It is written in **one file in the code**. So it is reviewed and tested, and the compiler finds a
misspelled name. What a plan *costs* isn't in it: prices change without a release.

There are three kinds of limits:

| Kind | Example | Checked |
|---|---|---|
| A feature is on or off | Reports only in Business | When it is used |
| How many exist now | 5 users | When one is added. Removing one makes room |
| How much in a month | 100 invoices | When one is made. Starts again on the 1st |

## PAY-PLAN-01 One file

`plans.ts`:

```ts
/** Everything that a plan can limit. `null` is unlimited. */
interface Plan {
  readonly features: { readonly reports: boolean; readonly api: boolean };
  readonly limits: Limits;
}

export interface Limits {
  readonly organizations: number | null;
  readonly users: number | null;
  readonly invoicesPerMonth: number | null;
}

export const plans = {
  starter: { features: { reports: false, api: false }, limits: { organizations: 1, users: 5, invoicesPerMonth: 100 } },
  business: { features: { reports: true, api: true }, limits: { organizations: 5, users: 50, invoicesPerMonth: null } },
} as const satisfies Record<string, Plan>;

export type PlanName = keyof typeof plans;

/** A customer's limits: those of the plan, with what the console added for this customer. */
export function limitsOf(plan: PlanName, extra: Partial<Limits>): Limits {
  return { ...plans[plan].limits, ...extra };
}
```

- **PAY-PLAN-01a** The code asks for a feature or a limit, never for a plan: `features.reports`, not `plan === "business"`. A new plan is then a few lines here, and
  nothing else.
- **PAY-PLAN-01b** `null` is unlimited. A large number such as `999999` is a limit that somebody reaches one day.
- **PAY-PLAN-01c** A plan that customers have is never made smaller. It gets a new name (`starter-2027`), and the old one stays for those who have it.

## PAY-PLAN-02 One customer can have more

The console can raise a single limit for one customer (`extra_limits`). Nobody makes a plan called "Acme".

- **PAY-PLAN-02a** It is kept when the plan changes.
- **PAY-PLAN-02b** The number of organizations stays in `customers.max_organizations` ([OPS-CUST-03](../operations-console/customers.md)). A change of the plan writes
  the plan's number there.

## PAY-PLAN-03 Count and check in one statement

The obvious way is wrong: count the invoices, compare, then add one. Two requests at the same moment both count 99, and both add the hundredth.
So one statement does both, and the database lets only one win:

```ts
import type { UnitOfWork } from "../../shared/database/unit-of-work";

/** Uses up some of a limit, in the transaction that makes the thing. Returns false when the limit is reached. */
export async function use(uow: Pick<UnitOfWork, "query">, customerId: string, name: string, period: string, limit: number | null, amount = 1): Promise<boolean> {
  const counted = await uow.query(
    `insert into usages as u (customer_id, name, period, used)
     select $1, $2, $3, $4 where $5::integer is null or $4::integer <= $5
     on conflict (customer_id, name, period) do update set used = u.used + excluded.used
     where $5::integer is null or u.used + excluded.used <= $5
     returning used`,
    [customerId, name, period, amount, limit],
  );
  return counted.length === 1;
}
```

- **PAY-PLAN-03a** It is called inside the `runFor` that makes the thing ([TECH-DATA-06](../../rules/tech-stack/data-access.md)), and so runs in the same transaction. When making the invoice fails, the count goes back by itself.
- **PAY-PLAN-03b** For things that exist now, `period` is `total`, and removing one lowers the count in the same transaction. For a month it is `2026-12`, in UTC.
- **PAY-PLAN-03c** The backend checks. The app may show "4 of 5 users" and hide the button ([AUTHZ-02](../authorization/index.md)).
- **PAY-PLAN-03d** With `multitenancy: database-per-organization`, the counter is in another database than the thing. The place is then taken first and given back when
  making it fails, as in OPS-CUST-03.

## PAY-PLAN-04 What a refusal says

| Case | Answer |
|---|---|
| The feature isn't in the plan | `403` with `FEATURE_NOT_IN_PLAN` |
| The limit is reached | `403` with `PLAN_LIMIT_REACHED`, the limit's name and its number |

The app then says what the limit is and who can change the plan. It isn't an error, and doesn't look like one.

## PAY-PLAN-05 Changing to a smaller plan

- **PAY-PLAN-05a** It is refused while the customer has more than the new plan allows: "You have 8 users, and Starter has 5." We never choose which users go.
- **PAY-PLAN-05b** A larger plan counts at once. A smaller one counts from the end of the time that is paid.

## Checked with

Postgres 17.11 (2026-12-24):

- *150 requests at once with a limit of 100: 100 were allowed, and the counter said 100.*
- *A request that failed after counting: the count went back.*
- *A limit of 0, asking for more than the limit at once, and no limit.*
