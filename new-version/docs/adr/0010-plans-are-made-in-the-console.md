---
status: "accepted"
date: 2027-01-01
---

# Plans are made in the operations console, not in a file of the code

## Context and Problem Statement

The guide puts the plans into one file of the code, `plans.ts` (PAY-PLAN-01), so that a change is reviewed and tested. The owner wants to define the plans himself in the operations console, with their prices, as in Hevseng, and without a release.

## Considered Options

- The plans in a file, and only extra limits in the console
- The plans in the database, and the kinds of limits in the code

## Decision Outcome

Chosen option: "The plans in the database, and the kinds of limits in the code", because the owner decides what he sells, and may change it on any day.

- **What can be limited stays in the code**: people, storage, recording. A new kind of limit needs code that checks it. The rest of PAY-PLAN-01 stays too: the code asks for a limit, never for a plan, and `null` is unlimited.
- **A plan can be made smaller**, unlike PAY-PLAN-01c says. The console first says how many customers that touches. It takes nothing away from anybody: what is there stays, and only new people and new files are refused.
- **A plan that was used is never deleted**, only retired.
- **Every change is in the audit log**, from what to what. That takes the place of the review of a file.
- **The price is only shown.** Payments are recorded by hand, with the amount that arrived.

### Consequences

- Good, because a new offer needs no release
- Bad, because a wrong number in the console counts at once for all customers of the plan
- Bad, because a test can't name the plans of a server: tests make their own

### Confirmation

Tests: a limit that goes below what is used, a plan in use that somebody wants to delete, two people who change the same plan at once, and the entry in the audit log.
