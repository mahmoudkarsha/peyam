---
status: "accepted"
date: 2026-12-31
---

# The new version has a new contract and a new database

## Context and Problem Statement

The guide moves an existing project with its API and its database **as they are** (ADOPT-PLAN-05, ADOPT-PLAN-06), because clients and data depend on them. Peyam has no production server and no data to keep. Its web app and its phone app move together with the API. Its data is in MongoDB, and the
owner chose PostgreSQL, because the database itself then keeps the organizations apart (row-level security).

## Considered Options

- A new contract and an empty PostgreSQL database, by the guide from the first day
- The old addresses and field names now, and the guide's names later

## Decision Outcome

Chosen option: "A new contract and an empty PostgreSQL database, by the guide from the first day", because nobody depends on the old ones, and Hevkar and Armanc, the owner's other projects, work the same way.

### Consequences

- Good, because every name follows the guide at once, and the first migration is a normal one
- Good, because PostgreSQL refuses a query that forgets the organization
- Bad, because the tests in `e2e/same-as-before/` can't send the same requests to both versions (ADOPT-TEST-01b, ADOPT-TEST-03a)
- Bad, because an old phone app can't talk to the new version: both get version 2.0.0

### Confirmation

The tests in `e2e/same-as-before/` speak a small language of their own: "Azad writes to the group", "Berfin receives it". Two drivers translate it, one for the old version and one for the new one. A driver only renames and rearranges, and never works anything out: otherwise it would hide a difference.
The tests themselves are the same for both. The old driver is deleted with the old version.
