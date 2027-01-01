# Design Principles

Part of [Design and Architecture](index.md). These rules apply to every app, whatever its
architecture. Review checks them (QUAL-REV-03).

## SOLID

### DES-PRIN-01 One reason to change

A class or module has one responsibility. If describing it needs "and", or it mixes levels
(HTTP parsing and SQL, rendering and data fetching), split it.

### DES-PRIN-02 Extend by adding, not by editing

When the same `switch`/`if` on a type or kind appears in more than one place, replace it with
polymorphism or a strategy. A new kind then adds a class instead of editing every switch.

### DES-PRIN-03 Subtypes keep the parent's promises

A subclass or implementation MUST work wherever its parent or interface is expected. An override
that throws "not supported", ignores an argument or weakens a guarantee is a design error. In
that case, use a different abstraction.

### DES-PRIN-04 Interfaces are small and shaped by their caller

An interface exposes what its callers need, not everything the implementation can do. A
repository offers the queries its use cases run, not a generic CRUD for every table.

### DES-PRIN-05 Depend on abstractions at boundaries only

- **DES-PRIN-05a** Code that holds business rules depends on interfaces it owns. The code that
  does the I/O implements them. Where each interface lives is set by the architecture.
- **DES-PRIN-05b** Interfaces exist only at boundaries (database, external services, clock,
  random) or where there are real alternative implementations. A one-to-one `IOrderService` /
  `OrderServiceImpl` pair is not allowed.

## Structure

### DES-PRIN-06 Composition over inheritance

Inheritance is used only for a real "is-a" relationship, and at most 2 levels below a framework
or abstract base class. It is never used just to share code: share code by composing a
collaborator instead.

### DES-PRIN-07 Build what the issue needs (KISS, YAGNI)

No speculative abstractions: no generic frameworks, plugin systems, config options or extension
points without a current user. The second real use case justifies an abstraction; the first
doesn't. Boundary interfaces (DES-PRIN-05b) are the exception.

### DES-PRIN-08 One source for each piece of knowledge (DRY)

A business rule, a constant or a mapping is defined once. Code that merely looks alike but would
change for different reasons is left alone ([QUAL-DUP-02](../code-quality/dead-code-and-duplication.md)).

### DES-PRIN-09 Talk to direct collaborators only (Law of Demeter)

Don't reach through objects: `order.customer.address.city` becomes `order.shippingCity()`, or the
caller receives what it needs. Fluent builders and stream or collection pipelines are fine.

### DES-PRIN-10 Encapsulate state

- **DES-PRIN-10a** Fields are private. Objects expose behaviour, not data to be changed from
  outside ("tell, don't ask").
- **DES-PRIN-10b** With `domain: rich` or `ddd`, entities have no public setters. State changes
  through methods named after business actions: `order.cancel()`, not
  `order.setStatus(CANCELLED)`. With `simple`, entities are data records
  ([DES-DOM-02a](../../choices/domain/index.md)).

### DES-PRIN-11 Immutable by default

Value objects, DTOs, events, commands and configuration are immutable. A method that returns a
collection returns a read-only one or a copy.

| Language | How |
|---|---|
| TypeScript | `readonly` fields, `Readonly<T>` / `ReadonlyArray<T>`, `as const` |
| Python | `@dataclass(frozen=True)`, `tuple`, `frozenset`, `Mapping` in signatures |
| Java | `record`, `final` fields, `List.copyOf()`, `Collections.unmodifiableList()` |
| Dart | `final` fields, `const` constructors, `freezed` classes, `List.unmodifiable()` |

### DES-PRIN-12 Business values are types, not primitives

Values with rules or units get their own type: `Money`, `Email`, `OrderId`, `Quantity`. The
type is created only through a factory or constructor that validates. Code then passes
`Money`, never `price: number` plus `currency: string`.

### DES-PRIN-13 Dependencies come through the constructor

- **DES-PRIN-13a** A class receives its collaborators through its constructor, and the DI
  container or the app wiring builds it.
- **DES-PRIN-13b** Not allowed: service locators, reading the DI container from business code,
  field or setter injection, and mutable global or static state. The only singletons are ones the
  DI container manages.
- **DES-PRIN-13c** Time, randomness and IDs come from injected collaborators (a `Clock`, an
  `IdGenerator`), so tests can control them.

## Anti-patterns

### DES-PRIN-14 These MUST NOT appear

| Anti-pattern | Looks like | Instead |
|---|---|---|
| God class | One service or component that does most of the feature | Split by responsibility (DES-PRIN-01) |
| Anemic model (when `domain` is `rich` or `ddd`) | Entities with only getters and setters; services hold all rules | Move the rules into the entity ([DES-DOM-03](../../choices/domain/index.md)) |
| Service locator | `container.get(OrderService)` inside business code | Constructor injection (DES-PRIN-13) |
| Deep inheritance | `BaseService` → `CrudService` → `OrderService` | Composition (DES-PRIN-06) |
| Primitive obsession | `string` emails and `number` prices everywhere | Value objects (DES-PRIN-12) |
| Swallowed exception | Empty `catch`, or catch-and-log-and-continue | Handle, translate or rethrow ([DES-ERR-07](error-handling.md)) |
| Logic in the edge | Business rules in controllers, routers, components or widgets | Move them to the layer the architecture names |
| Field injection | `@Autowired` on a field, `@Inject()` property | Constructor injection |
| Flag arguments | `save(order, true)` | Two methods, or an options object with named fields |
| Mutable global state | Module-level variables changed at runtime, static caches | State owned by an injected object |
