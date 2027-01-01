# Dependencies Never Form a Circle

The Acyclic Dependencies Principle of Robert C. Martin, for features, contexts, packages and services.

## How it works

`orders` uses `payments` when a file of `orders` imports something from it. Draw this as an arrow. Follow the arrows from any part: you must never come
back to where you started.

```mermaid
flowchart LR
  subgraph good["✅ One direction"]
    o1[orders] --> p1[payments] --> c1[customers]
    o1 --> c1
  end
  subgraph bad["❌ A circle"]
    o2[orders] --> p2[payments] --> c2[customers] --> o2
  end
```

Parts in a circle look like three parts, but they are one:

- **Understanding:** to read one, you have to read all of them.
- **Changing:** a change in one can break the next, and come back to the first.
- **Testing and moving:** none can be tested, replaced or taken out alone.
- **Starting:** in some languages the program finds a value that isn't there yet, and stops with an error that is hard to read.

A circle is easy to make by accident. `orders` has used `payments` for months. Then a refund needs the order's total, somebody adds one import to `payments`,
and everything still works. That's why a program checks it and not a person.

**A circle between features can hide from a check that looks at files.** Here no *file* leads back to itself, but the features do:

```
orders/place-order.ts  →  payments/index.ts  →  payments/charge.ts
payments/refund.ts     →  orders/index.ts    →  orders/order-total.ts
```

## STR-DEP-01 No circles, at any level

| Between | What an arrow is | Checked by |
|---|---|---|
| Files | An import | The linter, or the language |
| Features | An import of the other's entry point (STR-08) | A tool, per language ([STR-DEP-04](#str-dep-04-a-program-finds-every-circle)) |
| Contexts, with `domain: ddd` | The same | The same tool |
| Packages in `packages/` | A dependency in the package's build file | The package manager |
| Services | A call that waits for the answer | Review, with the container diagram ([DOC-DIA](../documentation/architecture-and-diagrams.md)) |

- **STR-DEP-01a** Imports of types count too. `payments` still can't change without `orders`.
- **STR-DEP-01b** A circle between services is the worst one. When A waits for B and B waits for A, both stop together, and neither can be released
  alone.
- **STR-DEP-01c** Inside a feature, the layers already have one direction (STR-07).

## STR-DEP-02 How to break a circle

Go through this list from the top, and take the first one that fits. The example: `orders` calls `payments` to charge the customer, and `payments` wants to set the order
to "paid".

| | Ask | Then |
|---|---|---|
| 1 | Is the code in the wrong feature? | Move it to the feature that owns the data or the rule. This solves most circles |
| 2 | Does one side only **tell** that something happened? | It publishes an event, and the other side listens |
| 3 | Does the one that is called need **an answer or a value**? | The caller passes it along: `charge(orderId, total)` |
| 4 | Does it need something that the caller can't know before? | It declares an interface in its own words, and the other side implements it |
| 5 | Do both need the same small thing without business rules, such as `Money`? | It moves to `shared/` (STR-09a) |
| 6 | Do the two always change together? | They are one feature. Join them |

**With an event**, the arrow turns around. `payments` publishes `PaymentReceived` and doesn't know who listens. `orders` listens, and sets the order to "paid".
Both arrows now go from `orders` to `payments`:

```ts
// ❌ payments/application/receive-payment.ts: payments knows orders
import { OrdersService } from "@/features/orders";
await this.orders.markAsPaid(orderId);

// ✅ payments/application/receive-payment.ts: payments only tells
this.events.publish(new PaymentReceived(orderId));

// ✅ orders/application/on-payment-received.ts: orders knows payments, as before
import { PaymentReceived } from "@/features/payments";
```

**With an interface**, the arrow turns around as well. `payments` declares `Payable { total(): Money }`, and `orders` implements it. The wiring in `config/` or the
feature's module connects the two.

- **STR-DEP-02a** The event or interface belongs to the side that must **not** know the other. An event that `orders` declares and `payments` publishes is still
  a circle.
- **STR-DEP-02b** In a frontend, `app/` can connect two features: the route puts `<PaymentPanel />` of `payments` into the page of `orders`, as a prop.
- **STR-DEP-02c** `shared/` is number 5 and not number 1. Business code that moves there only to break a circle belongs to nobody, and everything soon
  depends on it.

## STR-DEP-03 A circle isn't hidden

These make the error go away, and the circle stays:

| Language | Don't |
|---|---|
| NestJS | `forwardRef(() => PaymentsModule)` |
| Python | An import inside a function, or under `if TYPE_CHECKING:`, to escape a circular import |
| Spring Boot | `@Lazy` on a constructor parameter, `spring.main.allow-circular-references=true` |
| All | An `import()` while running, a third feature that only passes calls on, an exception in the check's config |

- **STR-DEP-03a** An agent that meets a circle uses STR-DEP-02. When that would move code between features, it tells the owner first which way it suggests.

## STR-DEP-04 A program finds every circle

It runs in `lint` or with the tests, so also in CI. It fails the build, and there is no list of allowed circles.

### TypeScript

`import/no-cycle` in [oxlint](../code-quality/linting.md) finds circles between files, but not the hidden kind above. So
[dependency-cruiser](https://github.com/sverweij/dependency-cruiser) checks whole folders, with [.dependency-cruiser.cjs](../../../../.dependency-cruiser.cjs) at the
root of the repo. One file is enough for all apps.

```bash
pnpm add -D dependency-cruiser @swc/core      # with -w in a monorepo
```

It's the last part of each app's `lint` script (without `../../` in a single-app repo):

```json
"lint": "tsc --noEmit && oxlint --deny-warnings && depcruise --config ../../.dependency-cruiser.cjs src"
```

It also reports an import that it can't find. Otherwise a wrong alias in the `tsconfig` would mean that nothing is checked, without a word. It reads
TypeScript with `@swc/core`. With pnpm it doesn't find our TypeScript 6 (QUAL-LINT-08) and warns that it is "likely to have missed TypeScript sources". With `@swc/core` it hasn't: in a shop it saw all 74 files, and a
circle of `import type` (2026-12-25).

Packages, in `pnpm-workspace.yaml`:

```yaml
disallowWorkspaceCycles: true
```

### Python

One more contract for [import-linter](https://import-linter.readthedocs.io/), in the app's `pyproject.toml`. The contract "Features meet only through their entry point" doesn't
see circles, because it allows entry points in both directions.

```toml
[[tool.importlinter.contracts]]
name = "Features never form a circle (STR-DEP-01)"
type = "acyclic_siblings"
ancestors = ["myapp.features"]   # domain: ddd: ["myapp.contexts", "myapp.contexts.*.features"]
depth = 0                        # only the features themselves; layers have their own contract
```

### Java

Nothing to add: `ApplicationModules.verify()` of Spring Modulith (JAVA-STR-09) reports circles.

### Dart

The test that each app copies (FLUTTER-FLAY-03) reports circles between features. With `flutter-mvvm` there can't be any: its features
never import each other.

### What was tested

One sample in every language: `orders` and `payments` use each other through their entry points, and a second version has only one direction. The circle is
reported and the valid version passes with dependency-cruiser 18.9, import-linter 2.18 and the Dart test; Spring Modulith 2.2 was tried with the circle. In TypeScript, `import type` and
`import()` are found too; in Python, imports inside functions and under `TYPE_CHECKING`. pnpm 10 refuses to install two packages that need each other.
Circles between services aren't checked by a tool.
