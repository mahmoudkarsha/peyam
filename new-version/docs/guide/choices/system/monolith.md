# Monolith

`system: monolith`. One backend has all the business features. It is one image, one release and one database.

## How it works

The danger of a monolith is that everything ends up connected with everything. So it is built as a **modular** monolith: each feature is a module with one entry point, and
others use only that.

```mermaid
flowchart LR
  subgraph api["apps/api"]
    orders["orders"] -->|"index.ts"| billing["billing"]
    orders -->|"event in the process"| mail["notifications"]
  end
  api --> db[("database")]
  api -.->|"helper"| login["apps/authentication"]
```

As long as that holds, a change stays in one module, and a module can still move out one day.

## SYS-MONO-01 The modules stay apart

- **SYS-MONO-01a** Features use each other only through the entry point (STR-08), and never in a circle ([STR-DEP](../../rules/structure/dependencies.md)). `guide check` and the linter
  find what breaks it.
- **SYS-MONO-01b** A feature reads and writes only its own tables. It asks the other feature for the rest. A `join` over tables of two features is allowed in read-only lists and
  reports.
- **SYS-MONO-01c** What must happen together is one transaction. Everything else may be an event in the process, or a [job](../async/jobs/index.md).

## SYS-MONO-02 Helpers

A helper is a further backend with one technical task, such as the login, or a Python app that reads documents.

- **SYS-MONO-02a** A helper has no business rules of its own. What only the main backend may call has paths that start with `/v1/internal/`, and the gateway answers `404`
  for them.
- **SYS-MONO-02b** The calls to it follow [DES-CALL](../../rules/design/calls-to-other-systems.md): a timeout, and an answer to "what if it is down".
- **SYS-MONO-02c** When a second backend gets business features and data of its own, the project has become `microservices`, and says so.

## SYS-MONO-03 Growing

First run several copies of the whole backend. That needs no code, when no copy keeps something in its memory or on its disk that the others need. Then move slow work into
[jobs](../async/jobs/index.md). Only what is still a problem after that is a reason for a service of its own.
