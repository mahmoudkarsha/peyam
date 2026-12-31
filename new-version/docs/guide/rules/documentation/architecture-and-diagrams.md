# Architecture and diagrams

Part of [Documentation](index.md).

Architecture is documented with diagrams that follow the [C4 model](https://c4model.com/) plus
four standard diagram types: ER, navigation, sequence and state.

## DOC-DIA-01 Mermaid only

Every diagram is a ` ```mermaid ` block inside a Markdown file, so it renders on GitHub, in
editors and in the docs site, and changes show up in diffs. No image files, draw.io, PlantUML
or other tools. C4 diagrams use Mermaid's C4 syntax (`C4Context`, `C4Container`, `C4Component`).

## DOC-DIA-02 Required diagrams

| Diagram | Mermaid type | Single-app repo | Monorepo | Required for |
|---|---|---|---|---|
| **Context** | `C4Context` | `docs/architecture.md` → `## Context` | root `docs/architecture.md` | Every project |
| **Containers** | `C4Container` | `docs/architecture.md` → `## Containers` | root `docs/architecture.md` | Every project |
| **Components** | `C4Component` | `docs/architecture.md` → `## Components` | `apps/<app>/docs/architecture.md` | Every app |
| **Data model** | `erDiagram` | `docs/architecture.md` → `## Data model` | `apps/<app>/docs/architecture.md` | Every backend app with a database |
| **Navigation** | `flowchart` | `docs/architecture.md` → `## Navigation` | `apps/<app>/docs/architecture.md` | Every frontend app |
| **Key flows** | `sequenceDiagram` | `docs/architecture.md` → `## Key flows` | root `docs/architecture.md` | Every flow that crosses containers |
| **Lifecycle** | `stateDiagram-v2` | Feature README → `## Lifecycle` | Feature README → `## Lifecycle` | Every entity with a status (DOC-DIA-05) |

- Templates: [templates/architecture.md](../../../architecture.md) (system, and single-app
  repos) and [templates/app-architecture.md](templates/app-architecture.md) (each app in a
  monorepo).
- `## Key flows` MAY say `None.` only when no flow crosses containers.
- Flows that stay inside one app MAY be documented under `## Flows` in the app's architecture doc.

## DOC-DIA-03 What each diagram shows

| Diagram | Shows | Leaves out |
|---|---|---|
| Context | The system as one box, the people who use it, the external systems it talks to | Anything inside the system |
| Containers | Every app, database, queue and cache; each arrow says what is exchanged and over which protocol | Features, classes |
| Components | Every feature of the app, `shared/`, and the containers and external systems they use; each arrow says how (call, event) | Layers, classes |
| Data model | Every table the app owns, primary and foreign keys, relationships with cardinality, and the columns business rules depend on | Columns no rule depends on |
| Navigation | Every screen or page with its route, and how users get from one to the next | Dialogs and widgets inside a screen |
| Key flows | One sequence diagram per flow; participants are people, containers and external systems; async messages use `-)` | Calls inside one container |
| Lifecycle | Every status value, every allowed transition labelled with what triggers it, start (`[*]`) and end states | Statuses of other entities |

## DOC-DIA-04 Names match the code

Diagram names are the names in the code, spelled the same way: containers are app folder names,
components are feature folder names, tables are real table names, states are enum values, routes
are real routes. Someone reading a diagram can search the code for any name in it.

## DOC-DIA-05 Every status lifecycle has a state diagram

When a feature owns an entity with a status (an enum field whose value changes over time), its
README MUST have a `## Lifecycle` section, placed after `## Business rules`, with one
`stateDiagram-v2` per such entity.

- The diagram is the specification: a transition the code allows but the diagram doesn't show is
  a bug, in the code or in the diagram.
- Business rules that restrict transitions refer to the diagram ("rule 2: see Lifecycle").
- Tests SHOULD cover every transition in the diagram, and at least one transition it forbids.

## DOC-DIA-06 Small and readable

- One diagram answers one question. A diagram SHOULD have at most about 15 boxes; split bigger
  ones (for example one container diagram per subsystem).
- Every diagram has a Mermaid `title` or sits under a heading that says what it shows.

## DOC-DIA-07 Updated on the same branch

A change that adds or removes an app, feature, table, route, status or cross-container flow MUST
update the diagram that shows it, on the same branch.

## DOC-DIA-08 Enforced in CI

- `guide check` ([Enforcement](index.md#enforcement)) fails when a required architecture
  doc, section or diagram type is missing, or a `## Lifecycle` section has no state diagram.
  In a monorepo, the public docs app (`type: docs-site`) needs no architecture doc.
- CI SHOULD also run [mermaid-cli](https://github.com/mermaid-js/mermaid-cli) (`mmdc`) over the
  Markdown files, so a diagram with a syntax error fails the build instead of rendering as an
  error box.

## Examples

**Context**

```mermaid
C4Context
  title Shop: system context
  Person(customer, "Customer", "Buys products")
  System(shop, "Shop", "Web and mobile shop")
  System_Ext(stripe, "Stripe", "Card payments")
  Rel(customer, shop, "Browses and orders")
  Rel(shop, stripe, "Charges cards", "HTTPS")
```

**Containers**

```mermaid
C4Container
  title Shop: containers
  Person(customer, "Customer")
  System_Boundary(shop, "Shop") {
    Container(web, "web", "React", "Shop website")
    Container(mobile, "mobile", "Flutter", "Shop app")
    Container(api, "api", "NestJS", "Orders, products, payments")
    ContainerDb(db, "Database", "PostgreSQL", "Orders and products")
  }
  System_Ext(stripe, "Stripe", "Card payments")
  Rel(customer, web, "Uses", "HTTPS")
  Rel(customer, mobile, "Uses")
  Rel(web, api, "Calls", "JSON/HTTPS")
  Rel(mobile, api, "Calls", "JSON/HTTPS")
  Rel(api, db, "Reads and writes", "SQL")
  Rel(api, stripe, "Charges cards", "HTTPS")
```

**Components** (the `api` app)

```mermaid
C4Component
  title api: components
  Container_Boundary(api, "api") {
    Component(orders, "orders", "Feature", "Order lifecycle")
    Component(products, "products", "Feature", "Catalogue and prices")
    Component(payments, "payments", "Feature", "Charges and refunds")
  }
  ContainerDb(db, "Database", "PostgreSQL")
  System_Ext(stripe, "Stripe")
  Rel(orders, products, "Reads prices", "call")
  Rel(payments, orders, "OrderPlacedEvent", "event")
  Rel(orders, db, "Reads and writes")
  Rel(payments, stripe, "Charges cards", "HTTPS")
```

**Data model**

```mermaid
erDiagram
  orders ||--|{ order_items : contains
  products ||--o{ order_items : "ordered as"
  orders {
    uuid id PK
    string status
    timestamp placed_at
  }
  order_items {
    uuid order_id FK
    uuid product_id FK
    int quantity
    int unit_price_cents
  }
  products {
    uuid id PK
    int price_cents
  }
```

**Navigation** (the `web` app)

```mermaid
flowchart LR
  home["Home /"] --> products["Products /products"]
  products --> product["Product /products/:id"]
  product --> cart["Cart /cart"]
  cart --> checkout["Checkout /checkout"]
  checkout --> done["Order placed /orders/:id"]
```

**Key flow**

```mermaid
sequenceDiagram
  title Checkout
  actor customer as Customer
  participant web
  participant api
  participant stripe as Stripe
  customer->>web: Pays
  web->>api: POST /orders
  api->>stripe: Create payment
  api-->>web: 201 order (PENDING)
  stripe-)api: Webhook: payment succeeded
  api->>api: order PENDING → PAID
```

**Lifecycle** (in the orders feature README)

```mermaid
stateDiagram-v2
  [*] --> PENDING
  PENDING --> PAID : payment succeeded
  PENDING --> CANCELLED : customer cancels
  PAID --> SHIPPED : warehouse ships
  PAID --> CANCELLED : customer cancels (refund)
  SHIPPED --> [*]
  CANCELLED --> [*]
```
