---
status: "accepted"
date: 2026-12-31
---

# Redis for jobs, limits, presence and live connections

## Context and Problem Statement

The API needs an in-memory database next to PostgreSQL, `redis` (DATA-MEM-01): jobs with BullMQ, counters for rate limits, who is online, who rings whom, and the messages between several copies of the API that hold live connections. The media server needs one too.

## Considered Options

- Redis
- Valkey
- Only PostgreSQL

## Decision Outcome

Chosen option: "Redis", because Peyam uses it today for all of this, and it works. Nothing in it is the only copy: what counts is in PostgreSQL.

### Consequences

- Good, because several copies of the API can serve the same conversation
- Good, because "online" and "ringing" end by themselves when nobody renews them
- Bad, because one more service with its own memory limit and backup
