# Domain Models

**Choice, per app** of type `backend`, `library` or `cli`. Setting: `domain:` in
[`project.yml`](../../project-file.md). Default: `rich`. How to choose is in
[DES-ARCH-03](../architecture/index.md).

## DES-DOM-01 Three styles

Apps of type `backend`, `library` or `cli` declare one domain model style in `project.yml`
(DES-ARCH-01). It decides where business rules live:

| `domain` | Business rules live in | Allowed with |
|---|---|---|
| `simple` | The handler of each use case (transaction script) | `vertical-slice` |
| `rich` | Entities, value objects and domain services | `layered`, `hexagonal`, `clean` |
| `ddd` | Like `rich`, plus aggregates and bounded contexts | `layered`, `hexagonal`, `clean` |

Frontends have no `domain` setting. Their `domain/` layer holds types and pure rules only.

## DES-DOM-02 `simple`: transaction scripts

- **DES-DOM-02a** Each use case's handler reads the data, applies the rules and saves the result.
  Entities are plain data records.
- **DES-DOM-02b** A rule needed by a second handler moves to a pure function in the feature's
  shared folder. It is never copied.
- **DES-DOM-02c** When handlers grow past the complexity limits
  ([QUAL-CPLX](../../rules/code-quality/complexity.md)), or the same entity state is checked in
  several handlers, the app has outgrown `simple`: move to `rich` (DES-ARCH-05c).

## DES-DOM-03 `rich`: entities own their rules

- **DES-DOM-03a** **Entities** hold their state and the rules that change it. They have no public
  setters (DES-PRIN-10b). A method that changes state is named after the business action and
  throws a domain error when the rule says no:

  ```ts
  order.cancel(); // throws OrderAlreadyShippedError when shipped
  ```

- **DES-DOM-03b** **Always valid:** an entity is created only through its constructor or a static
  factory (`Order.place(...)`), which checks every rule. Loading from the database uses a
  separate restore path that skips the creation-only rules (`Order.restore(...)`).
- **DES-DOM-03c** **Value objects** for business values (DES-PRIN-12): immutable, validated on
  creation, compared by value.
- **DES-DOM-03d** **Domain services** hold a rule that spans several entities and belongs to none
  of them, like a price from an order plus a customer's discount. They are pure: no I/O, no
  repositories.
- **DES-DOM-03e** **Application services** coordinate: load entities through repositories, call
  entity methods and domain services, save, publish events. They hold no business rules. A
  service method with an `if` on entity state is a rule in the wrong place.
- **DES-DOM-03f** **One repository per entity that is loaded on its own.** It loads and saves the
  whole entity, including the child objects it owns.
- **DES-DOM-03g** **Domain events:** the entity records what happened (`OrderPlaced`). The
  application service publishes the recorded events after saving. Handlers in other features
  react to them.
- **DES-DOM-03h** Domain objects don't import the web framework, the ORM or the HTTP client.
  Persistence models are separate classes, mapped in the infrastructure (STR-07b).

## DES-DOM-04 `ddd`

Everything in `rich`, plus bounded contexts (features grouped by business area, each with its own
language and public API) and aggregates (consistency boundaries with one root). The rules and
the per-stack configs are in [ddd/](ddd/index.md) (DES-DDD-*).
