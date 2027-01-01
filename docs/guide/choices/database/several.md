# Several Databases in One Backend

A backend may use more than one kind of database, such as `database: [postgres, mongodb]`. The rules of
[Databases](index.md) apply to each of them.

## How it works

Each kind of database is good at something. A second one makes that part faster or simpler, and everything else harder:

- **One more thing to run:** updates, backups, a restore to practise, memory, alerts.
- **No common transaction.** Postgres can save two tables completely or not at all. Nothing does that across two databases.
  When the app stops between the two writes, one has the change and the other doesn't.

So the question is never "which database is best for this?" but "is it so much better that it's worth a second one?". Postgres
does more than people expect: JSON documents (`jsonb`), queues (`for update skip locked`), full-text search, search by meaning (pgvector),
and trees (`with recursive`). Try that first.

## DATA-MANY-01 Every database other than plain Postgres needs an ADR

It says what was tried in Postgres, or why it can't work there, and names the rule of that database (`DATA-MONGO-01`, …).
`guide check` looks for it.

## DATA-MANY-02 Each piece of data has one home

- **DATA-MANY-02a** For each kind of data, one database is its **home**. It is written there first, and it is right when two
  databases disagree. The feature's README says which one, under `## Data`.
- **DATA-MANY-02b** The same data in another database is a **copy**. It can be deleted and built again from the home, and a script
  in the repo does that (`scripts/rebuild-<copy>.sh`). It also repairs a copy that went wrong.
- **DATA-MANY-02c** Only the home has rules, such as unique names and references. A copy is only for reading.

## DATA-MANY-03 The copy is updated through the outbox

```mermaid
sequenceDiagram
  participant A as api
  participant P as Postgres (home)
  participant W as worker
  participant M as other database (copy)
  A->>P: one transaction: the order + a row in outbox
  A-->>A: answers the user
  W->>P: reads the outbox
  W->>M: writes the copy
  W->>P: marks the row as done
```

- **DATA-MANY-03a** A request never writes to two databases one after the other. It writes to the home, with a row in the outbox in
  the same transaction ([DATA-SCH-08](../../rules/data/schema-design.md)). A worker then updates the copy.
- **DATA-MANY-03b** The worker may do a row twice, so it writes the whole new state ("this order is now SHIPPED"), never a change
  ("add 1").
- **DATA-MANY-03c** The copy is therefore a little behind, usually less than a second. A screen that shows what the user just saved
  reads from the home.

## DATA-MANY-04 One library per database

Each database has one library in the app (TECH-DATA-01a), used only in the layer for data access. The rest of the app sees a
repository and doesn't know which database is behind it.

## DATA-MANY-05 Back up and restore

- **DATA-MANY-05a** Every home has a backup. A copy needs none.
- **DATA-MANY-05b** The backups of two databases are never from the same moment. After restoring one of them, the copies are built
  again. Its restore runbook says how.

## Enforcement

`guide check` fails when a database that needs an ADR has none, or runs on a server without its backup. The rest is checked in
review.
