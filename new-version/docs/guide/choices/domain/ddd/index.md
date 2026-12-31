# DDD Domain Style

Part of [Design and Architecture](../index.md). Declared as `domain: ddd`
([DES-DOM-01](../index.md)), together with `architecture: layered`, `hexagonal` or
`clean`.

**Stack files:** [NestJS](nestjs.md) · Spring Boot · FastAPI

**Pick it when** the business has several areas whose words mean different things (an "account"
in billing vs in authentication), or rules that must hold across several entities at once. Based on Eric
Evans' *Domain-Driven Design* and Vaughn Vernon's
[Effective Aggregate Design](https://www.dddcommunity.org/library/vernon_2011/).

`ddd` is everything in `rich` ([DES-DOM-03](../index.md)) plus two things:

- **Bounded contexts.** Features are grouped into contexts, each with its own language.
- **Aggregates.** Entities are grouped into consistency boundaries.

The architecture still decides the folders inside each feature.

## Bounded contexts

### DES-DDD-01 Contexts are folders that group features

```
src/
├── main.*
├── config/
├── shared/                         # technical code only: no business concepts
└── contexts/
    ├── billing/
    │   ├── <entry point>           # the context's public API: facade + integration events
    │   ├── README.md               # purpose and glossary (DES-DDD-03)
    │   ├── shared/                 # code 2+ features of this context use
    │   └── features/
    │       ├── invoices/           # folders set by the architecture
    │       └── refunds/
    └── ordering/
        └── …
```

- **DES-DDD-01a** Every feature belongs to exactly one context. A context is named after a
  business area (a noun): `billing`, `ordering`, `catalog`.
- **DES-DDD-01b** In a `ddd` app, `features/` exists only inside contexts. STR-05 … 08 apply
  to features inside their context.
- **DES-DDD-01c** The context's entry point is its public API: facade services other contexts
  may call, and the integration events they may listen to (DES-DDD-06). Nothing else is exported.
- **DES-DDD-01d** The context's `shared/` holds code that two or more of its features use, like
  value objects or a domain service. Like app `shared/` (STR-09), it never imports a feature.
- **DES-DDD-01e** App-level `shared/` holds technical code only: errors base class, HTTP, database,
  events plumbing. A business concept shared by several contexts (a shared kernel) needs an ADR.

### DES-DDD-02 Each context has its own model

The same real-world thing MAY be modelled differently in each context. `Customer` in `billing`
(payment terms, tax ID) and `Customer` in `ordering` (shipping address) are separate classes.
They share only an ID.

### DES-DDD-03 Each context has a glossary

The context README has a **Glossary** section: each business term used in this context, with its
meaning here. Code in the context uses these words (STYLE-NAME-02). When a word means something
else in another context, the glossary says so.

### DES-DDD-04 The app has a context map

The app's architecture doc ([DOC-DIA](../../../rules/documentation/architecture-and-diagrams.md))
has a **Context map** section. It is a Mermaid flowchart with one node per context and one edge
per relationship, labelled with the relationship type from DDD:

| Relationship | Meaning |
|---|---|
| Customer–supplier (`U` → `D`) | The upstream context provides what the downstream one needs |
| Conformist | The downstream context uses the upstream model as it is |
| Anti-corruption layer (ACL) | The downstream context translates the upstream model into its own |
| Open host service, published language | The upstream context offers a stable API and event format for everyone |
| Shared kernel | Both share part of the model (needs an ADR, DES-DDD-01e) |

```mermaid
flowchart LR
  ordering -->|"customer-supplier, ACL"| billing
  billing -->|"published language: InvoicePaid"| ordering
```

### DES-DDD-05 Contexts talk through ports and their public API

- **DES-DDD-05a** Code in one context imports another context only through that context's entry
  point. Never its features, its `shared/` or its internals.
- **DES-DDD-05b** Only adapters call another context: `infrastructure/` in `layered`, a driven
  adapter in `hexagonal`, `adapters/gateways/` in `clean`. The calling context defines a port in
  its own language (`CustomerCreditCheck`), and the adapter translates the other context's types
  into it. This adapter is the anti-corruption layer.
- **DES-DDD-05c** A context's domain never uses another context's types.
- **DES-DDD-05d** Contexts never depend on each other in a circle. When both need the other, one of the two directions becomes an integration event
  ([STR-DEP-02](../../../rules/structure/dependencies.md)).

### DES-DDD-06 Integration events cross contexts

- **DES-DDD-06a** Domain events stay inside their context. An event another context may react to
  is an **integration event**: an immutable record with plain fields, named in the past tense,
  declared in the context's `shared/` and exported from its entry point.
- **DES-DDD-06b** The publishing context maps its domain event to the integration event in its
  application layer. Inside one app it is published after the commit. When the other context is
  another app, it is saved in the outbox, inside the transaction ([ASYNC-MSG-03](../../async/index.md)).
- **DES-DDD-06c** An integration event is a contract. An incompatible change creates a new
  version (`InvoicePaidV2`), and the old one is published until no listener uses it.
- **DES-DDD-06d** The receiving context handles it in an adapter, which translates it and calls one
  of its own use cases.

## Aggregates

### DES-DDD-07 An aggregate is a consistency boundary

- **DES-DDD-07a** An aggregate is a cluster of entities and value objects with one **root**
  entity. Code outside the aggregate holds references only to the root.
- **DES-DDD-07b** Child entities change only through the root's methods. The root enforces every
  invariant of the aggregate, so the aggregate is consistent at the end of each transaction.
- **DES-DDD-07c** **One repository per aggregate root.** Child entities have no repository; they
  are loaded and saved with their root. This replaces DES-DOM-03f.
- **DES-DDD-07d** **Other aggregates are referenced by ID**, as a value object (`CustomerId`),
  never by object reference.
- **DES-DDD-07e** Aggregates are small: the root plus only what must be consistent with it in the
  same transaction.

### DES-DDD-08 One transaction changes one aggregate

A use case SHOULD change one aggregate per transaction. Other aggregates that must follow react
to its domain events after the commit (eventual consistency). Changing several in one transaction
is allowed when the business needs them consistent immediately; the commit message says why.

```ts
// Order is the root; OrderLine is a child entity with no repository of its own.
class Order {
  private readonly lines: OrderLine[] = [];

  addLine(productId: ProductId, quantity: Quantity, price: Money): void {
    if (this.status !== "DRAFT") throw new OrderNotEditableError(this.id);
    if (this.lines.length >= MAX_LINES) throw new OrderTooLargeError(this.id);
    this.lines.push(OrderLine.create(productId, quantity, price));
  }
}
```

## Enforcement

### DES-DDD-09 Context boundaries are checked by tools

The architecture's boundary config is extended per stack so that it fails the build when:

- a context imports another context other than through its entry point (DES-DDD-05a);
- anything but an adapter imports another context (DES-DDD-05b);
- a context's `shared/` imports a feature (DES-DDD-01d);
- contexts depend on each other in a circle (DES-DDD-05d).

| Stack | Tool |
|---|---|
| NestJS | `eslint-plugin-boundaries` ([NEST-DDD-03](nestjs.md)), and dependency-cruiser for circles |
| Spring Boot | Spring Modulith nested modules (JAVA-DDD-03); DES-DDD-05b in review |
| FastAPI | `import-linter` (PY-DDD-03) |

`guide check` looks at the folders of NestJS and FastAPI apps: with `domain: ddd`, no `features/` outside the contexts (DES-DDD-01b) and a glossary in every context's README (DES-DDD-03). An app
with another domain style has no `contexts/`. In Java a context is a package without such a folder, so there it is checked in review.

Aggregate rules (DES-DDD-07, 08) are checked in review.
