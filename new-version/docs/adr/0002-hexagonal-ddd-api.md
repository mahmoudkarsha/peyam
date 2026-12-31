---
status: "accepted"
date: 2026-12-31
---

# The API is hexagonal, with DDD

## Context and Problem Statement

`apps/api` needs an architecture (DES-ARCH-05b). Today its rules are in services that write to the database and to open connections in the same function.

## Considered Options

- `hexagonal` with `ddd`
- `layered` with `rich`

## Decision Outcome

Chosen option: "`hexagonal` with `ddd`", because question 3 of DES-ARCH-03 fits: the API talks to many outside systems (media server, recorder, file storage, virus scanner, mail, push services), and serves the same use cases through several entry points (HTTP, live connection, webhook, jobs). A call
has rules over several entities: its path, its participants, its recording. The owner's other two projects are built the same way.

### Consequences

- Good, because the areas and their order stop circles, and a tool checks them
- Good, because the media server can move or be replaced behind one adapter
- Bad, because there are more files than today

### Confirmation

The areas and their order are in [the architecture of the API](../../apps/api/docs/architecture.md). The linter and dependency-cruiser check them (DES-DDD-09).
