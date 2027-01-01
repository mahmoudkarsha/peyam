# Subscriptions

What each customer may use, until when, and what they paid. Everybody is a customer with a plan, and nobody pays in the app: a super admin writes down what arrived ([ADR 0010](../../../../../../../docs/adr/0010-plans-are-made-in-the-console.md)).

## How it works

A **plan** has limits: people, storage, recording. Each customer has one **subscription**: a plan, a day until which it is paid, and perhaps limits of its own (`extraLimits`). It counts for all organizations of the customer together.

What a customer may do follows from the date alone, at each request. No job has to run for it:

| Access      | When                                                                                       |
| ----------- | ------------------------------------------------------------------------------------------ |
| `FULL`      | Until the end, with its last second                                                        |
| `REMINDER`  | 14 days after it, when it was paid by hand and not cancelled: everything works, and we ask |
| `READ_ONLY` | After that. After a trial and after a cancellation, right after the end                    |

## Responsibilities

- Plans: making, changing, retiring and deleting them.
- The subscription of each customer, and payments that are recorded by hand.
- How many people a customer may have, and how much they may store.
- Emails before the end, and when the storage fills up.

Not responsible for: whether a super admin asks and may (`operations`); counting what one organization stores (`chat`, `calls`); refusing requests after the end (`shared/authorization/read-only.ts` has the list, and asks here); switching recording off ([organization-settings](../organization-settings/README.md)).

## Public API

| Name                                                                                             | Kind    | Purpose                                                                                        |
| ------------------------------------------------------------------------------------------------ | ------- | ---------------------------------------------------------------------------------------------- |
| `Plans`                                                                                          | Service | Plans, for the operations console                                                              |
| `Subscriptions.begin`                                                                            | Service | For a customer that is made now, in the same transaction. Whoever makes a customer calls it    |
| `Subscriptions.get`, `list`, `change`, `erase`                                                   | Service | What a customer has                                                                            |
| `Payments.list`, `record`, `cancel`                                                              | Service | Payments by hand                                                                               |
| `OrganizationPlan.of`                                                                            | Service | The limits of an organization now, and whether it is read-only                                 |
| `PeopleLimit.takePlace`, `takePlaceAt`                                                           | Service | Before somebody becomes a member, in the same transaction                                      |
| `CustomerStorage.limitFor`, `note`                                                               | Service | How much an organization may store, and what it has stored now. In the transaction of the file |
| `PlanAllowsLess`                                                                                 | Event   | The organizations of a customer look at what they may still do                                 |
| [`getSubscription`, `listOfferedPlans`](../../../../../../../contracts/paths/subscriptions.yaml) | HTTP    | The own plan, for owners and admins                                                            |

## Business rules

1. A new installation has Starter (10 people, 10 GiB), Business (50, 100 GiB) and Enterprise (any number, 1 TiB), with recording, 14 days of trial and no price. Super admins change all of it.
2. Every customer has a subscription: from the console, from a sign-up, from the seed, and the customers that were there before. A new one begins with the trial of the default plan, unless the super admin says something else.
3. One plan is the default. It can't be retired or deleted (`PLAN_IS_DEFAULT`).
4. A plan that a customer has or had isn't deleted (`PLAN_IN_USE`). Retired, it stays for who has it, and nobody new gets it (`PLAN_RETIRED`).
5. A change of a plan counts at once for everybody who has it.
6. A larger plan counts at once. A smaller one waits until the end of what is paid (`nextPlan`), and only for a customer who fits in it (`CUSTOMER_ABOVE_PLAN` names the limit).
7. A payment goes on from the end of what was paid: early, and up to 14 days late. After that, after a trial and after a cancellation it begins at that moment. It ends the cancellation.
8. Only the newest payment of a customer can be taken back (`PAYMENT_NOT_NEWEST`). Then the time and the plan are as they were before it. It stays in the list.
9. The same `Idempotency-Key` records a payment once.
10. Money is a whole number of the smallest unit with its currency. There is no arithmetic with it.
11. **People** are counted once each over all organizations of the customer, with a lock on the customer until the transaction ends. So of many at the same moment only as many get in as there is room for (`PLAN_LIMIT_REACHED`). Invitations that are open don't count.
12. **Storage**: whoever stores asks `limitFor` in its transaction, which holds the same lock, and says `note` after every change. A recording that is finished counts also when there is no room.
13. At 80 % and at 100 % of the storage the owners and the super admins get an email, once for each time that the line is crossed.
14. Super admins get an email 30 and 7 days before the end, and the owners 7 days before. A trial that is shorter than 30 days doesn't begin with the first one.
15. Nothing is ever deleted or hidden because of a plan. A limit that is lowered only keeps new things out. Recording goes off when a plan doesn't have it, the recordings stay.
16. Owners and admins see their own customer: numbers, never our note. Members see nothing of it, only that the organization is read-only.
17. Everything that changes is in the audit log, from what to what: `plan.created`, `plan.updated`, `plan.retired`, `plan.unretired`, `plan.deleted`, `subscription.created`, `subscription.updated`, `subscription.next-plan-began`, `payment.recorded`, `payment.cancelled`. What somebody wrote is left out: a note, and why a payment was taken back. That is kept with the payment, and the log says only whether there is a reason.
18. When a customer is erased, its payments stay with its name, without the note, without why it was taken back and without who recorded them.

## Schedules

| Name                      | When            | Does                                                                                |
| ------------------------- | --------------- | ----------------------------------------------------------------------------------- |
| `begin-next-plans`        | Every 5 minutes | Notes that a smaller plan has begun, and tells the organizations. It counts already |
| `remind-of-subscriptions` | 06:00 UTC       | The emails of rule 14, and of rule 13 when a limit was lowered                      |

## Data

`organizations.plans`, `subscriptions` (one for each customer), `payments` and `storage_usages` (one number for each organization). None has row-level security: they belong to customers, who are above the organizations.

Personal data: which super admin recorded a payment, and what somebody writes into a note; both until the customer is erased.

## Dependencies

- `CONTACT_EMAIL` and `CONTACT_PHONE`: whom a customer asks for another plan.
- Nothing in this area is asked. `customers`, `organization-creation`, `members`, `organization-settings` and `data-deletion` ask this one.
