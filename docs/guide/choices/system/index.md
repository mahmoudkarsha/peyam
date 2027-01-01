# System

**Choice, per project with a backend.** Whether the backend is one system or many services. Setting: `system:` in [`project.yml`](../../project-file.md).
Default: `monolith`.

This is about the **whole** project. How one app is built inside is its [architecture](../architecture/index.md).

## How it works

Both ways have the same features, such as orders, billing and shipping. The difference is what lies **between** them.

```mermaid
flowchart LR
  subgraph mono["monolith"]
    direction TB
    o1["orders"] -->|"function call"| b1["billing"]
    o1 --> d1[("one database")]
    b1 --> d1
  end
  subgraph micro["microservices"]
    direction TB
    o2["orders"] -->|"network"| b2["billing"]
    o2 --> d2[("orders' data")]
    b2 --> d3[("billing's data")]
  end
```

A function call always arrives, takes no time, and is undone together with everything else when the transaction fails. A call over the network can be slow, get lost,
or arrive twice, and nothing undoes it. So everything between two services needs what a monolith gets for free:

| | `monolith` | `microservices` |
|---|---|---|
| A change over two areas | One transaction | A saga, with an undo step for each step |
| One list with data of two areas | A `join` | Two calls, or a copy that events keep up to date |
| Renaming something that others use | The compiler finds every place | Both versions run next to each other for a while |
| Finding a mistake | One log, one stack trace | A trace over several services |
| Releasing | Everything together | Each alone. That is what it is for |
| Growing | Copies of the whole | Copies of the busy part only |

What microservices solve is mostly a problem of **people**: many teams that wait for each other's releases. One person, or one team, doesn't have that problem, and pays
the whole price. That is why the default is the monolith, also in large companies when they start something new.

A monolith isn't a lump. Its features are kept apart by the same borders, which a program checks. A feature that has to leave later already has one entry point, and its
own tables.

## SYS-01 Which one

| Option | Pick it when |
|---|---|
| [`monolith`](monolith.md) | One team, or a new project whose borders nobody knows yet |
| `microservices` | Several teams that must release without each other, or a part that differs so much in load, security or language that it can't live with the rest. An ADR names `SYS-MICRO-01` |

- **SYS-01a** Several backends don't make microservices. A monolith may have [helpers](monolith.md#sys-mono-02-helpers) beside it: a login service, or a Python app for one job.
- **SYS-01b** Going from a monolith to services happens one feature at a time (SYS-MICRO-06). The other way is as good a decision, when the reason for a split is gone.

## What comes with it

- How a service finds another one: [`service-discovery`](../service-discovery/index.md)
- Asking another service and waiting for the answer: `sync`
- Work for later, and telling others that something happened: [`async`](../async/index.md)
