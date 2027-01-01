# Hexagonal Architecture (Ports and Adapters)

Part of [Design and Architecture](../index.md). Declared as `architecture: hexagonal`
([DES-ARCH-01](../index.md)).

**For:** `backend`, `library`, `cli`. **Domain:** `rich` or `ddd`.

**Stack files:** [NestJS](nestjs.md) · Spring Boot · FastAPI

**Pick it when** the app talks to several external systems (payments, email, queues, other
APIs), or the same use cases are started from more than one place (HTTP, a message queue, a CLI,
a scheduler). Based on Alistair Cockburn's
[Hexagonal Architecture](https://alistair.cockburn.us/hexagonal-architecture/).

The application (domain plus use cases) sits in the middle and knows nothing about the outside
world. It talks to it only through **ports**, which are interfaces it owns. **Adapters** connect
a port to one technology:

- **Driving adapters** call into the application: HTTP controllers, message consumers, CLI
  commands, scheduled jobs.
- **Driven adapters** are called by the application through its ports: the database, the payment
  provider, the email service, the message broker.

## DES-HEX-01 Folders

| Folder | Contains | MUST NOT contain |
|---|---|---|
| `domain/` | Entities, value objects, domain services, domain errors, domain events | Ports, imports from frameworks, ORMs, HTTP clients or other folders |
| `application/` | Application services (one method per use case) and the transaction boundary | Technology: HTTP types, ORM or SQL code, SDK clients |
| `application/ports/` | **Driven ports:** every interface the application needs from outside, including repositories | Implementations |
| `adapters/driving/<technology>/` | One folder per entry point: `web/`, `events/`, `messaging/`, `cli/`, `scheduler/`. Request/response DTOs and their mapping live here | Business rules, calls to driven adapters |
| `adapters/driven/<technology>/` | One folder per external system: `persistence/`, `payment/`, `email/`. ORM models and mappers live in `persistence/` | Business rules |

The words `driving` and `driven` are used instead of `in` and `out` because `in` is a reserved
word in Python. STR-06a … c apply.

## DES-HEX-02 Dependencies point inwards

```mermaid
flowchart LR
  driving["adapters/driving/*"] --> application
  driven["adapters/driven/*"] -->|implements ports| application
  application --> domain
  driving --> domain
  driven --> domain
```

| Folder | MAY import |
|---|---|
| `domain/` | Nothing outside `domain/` (and framework-free `shared/` code) |
| `application/` | `domain/` |
| `adapters/driving/<x>/` | `application/`, `domain/` |
| `adapters/driven/<x>/` | `application/` (to implement its ports), `domain/` |

- **DES-HEX-02a** Adapters never import each other, even inside the same feature. A controller
  never calls a repository implementation, and the persistence adapter never calls the payment
  adapter.
- **DES-HEX-02b** A driven adapter only implements ports. It never calls an application service
  (checked in review; the tools can't tell a port from a service).
- **DES-HEX-02c** The feature's wiring binds each port to its adapter and MAY import every folder
  (STR-07c).

## DES-HEX-03 Ports

- **DES-HEX-03a** **Driven ports** live in `application/ports/`, one file per port. They are
  shaped by what the use cases need, in the application's language (DES-PRIN-04):
  `PaymentGateway.charge(orderId, amount)`, not a copy of the provider's SDK.
- **DES-HEX-03b** Repository interfaces are driven ports too, so they live in
  `application/ports/`, not in `domain/`.
- **DES-HEX-03c** **Driving ports** are the application services' public methods. No interface is
  written for them, since there is only one implementation (DES-PRIN-05b).
- **DES-HEX-03d** Every driven port has a real adapter. Tests MAY add an in-memory fake for it
  (rules/testing).

## DES-HEX-04 Adapters

- **DES-HEX-04a** An adapter is named after its technology and its port:
  `StripePaymentGateway`, `SmtpEmailSender`, `DbOrderRepository`. A driving adapter is named
  after its entry point: `OrderController`, `PaymentCompletedConsumer`, `CancelOrderCommand`.
- **DES-HEX-04b** A driving adapter translates its input into a call to **one** application
  service method, and the result back. It holds no rules (like DES-LAY-05).
- **DES-HEX-04c** A driven adapter translates between the port's types and its technology, and
  turns the technology's errors into domain errors or lets them through as unexpected
  (DES-ERR-07b).
- **DES-HEX-04d** Adding a new entry point or swapping a provider means adding an adapter folder.
  If `application/` or `domain/` must change for it, a port is leaking technology.

## DES-HEX-05 Where each pattern goes

| Pattern | Folder |
|---|---|
| Entity, value object, factory, domain service, domain error, domain event | `domain/` |
| Application service, transaction boundary | `application/` |
| Repository interface, gateway interface, event publisher interface | `application/ports/` |
| Controller, request and response DTOs | `adapters/driving/web/` |
| Listener for another feature's events | `adapters/driving/events/` |
| Consumer of a queue | `adapters/driving/messaging/` |
| Repository implementation, ORM model, persistence mapper | `adapters/driven/persistence/` |
| External-service client, event publisher implementation | `adapters/driven/<system>/` |

## DES-HEX-06 Use cases, transactions and events

Same as layered: one public method per use case, one use case is one transaction started by the
application service, and recorded domain events are published after the commit (DES-LAY-04,
DES-LAY-06). Two differences:

- **DES-HEX-06a** Events inside the app are published through a driven port (`EventPublisher` in
  `application/ports/`), after the commit. Messages to other apps go through a second port, `Outbox`,
  **inside** the transaction ([ASYNC-MSG-03](../../async/index.md)). One can't later take the place of
  the other: a broker behind `EventPublisher` would lose events in a crash.
- **DES-HEX-06b** Another feature's events are received by a driving adapter
  (`adapters/driving/events/`), which calls one application service method.

## DES-HEX-07 Enforcement

Each stack file gives the config. It MUST fail the build on any import DES-HEX-02 doesn't allow,
including one adapter importing another.

| Stack | Tool |
|---|---|
| NestJS | `eslint-plugin-boundaries` ([NEST-HEX-05](nestjs.md)) |
| Spring Boot | Spring Modulith for features, ArchUnit for folders (JAVA-HEX-05) |
| FastAPI | `import-linter` (PY-HEX-05) |
