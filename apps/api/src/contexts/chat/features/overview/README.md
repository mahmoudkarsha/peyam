# Overview

The numbers of an organization that its owners and admins see first.

## Responsibilities

- How many members there are and how many are online, how many conversations, how many messages in the last 24 hours, and how full the storage is.

Not responsible for: counting what is stored ([files](../files/README.md)), and what a plan allows (the area `operations`, through `StorageLimits` of files).

## Public API

| Name                  | Kind    | Purpose                                                                         |
| --------------------- | ------- | ------------------------------------------------------------------------------- |
| `MessageTotals.since` | Service | One sum of the messages in many organizations, for the overview of the platform |

## Business rules

1. Owners and admins see it.
2. Files, pictures and recordings are one sum. It isn't split, because recordings are only for owners ([ADR 0006](../../../../../../../docs/adr/0006-recordings-belong-to-the-organization.md)).
3. From 80 % of the limit the storage is `NEARLY_FULL`, and from 100 % `FULL`. Without a limit it is always `NORMAL`, and the limit is missing.
4. The platform gets one sum over all organizations, and never the number of one. Each is counted in its own transaction, so row-level security holds here too.
5. While Redis is away nobody counts as online. The other numbers still come.

## Data

None of its own. It counts when it is asked: the conversations of the organization, and only the messages of the last day, which have an index for it. The sum of the storage is kept by files. The members are read in parts of 1,000, to ask who of them is online.

Personal data: none.

## Dependencies

- `organizations`: the members.
- [files](../files/README.md): the sum, and the limit.
- `shared/live`: who is online.
