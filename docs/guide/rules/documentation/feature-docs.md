# Feature docs

Part of [Documentation](index.md).

## DOC-FEAT-01 Every feature has a README

Every feature folder MUST have a `README.md` at its root, copied from
[templates/feature-README.md](templates/feature-README.md) and filled in.

## DOC-FEAT-02 The template's headings are required

The README MUST start with `# <Feature name>` and a one-sentence summary, then contain these
headings, spelled exactly like this and in this order:

| Heading | What goes in it |
|---|---|
| `## Responsibilities` | What the feature owns. Add "Not responsible for:" when people might expect something here that lives elsewhere. |
| `## Public API` | What other features may use through the entry point: name, kind, one-line purpose. |
| `## Business rules` | Numbered rules the code enforces. |
| `## Data` | Backend: tables or collections the feature owns. Frontend: server state it loads and caches. Always ends with a `Personal data:` line ([SEC-PII-02](../security/personal-data.md)). |
| `## Dependencies` | Other features and external services it uses, and why. |

- A required section with nothing to say contains `None.`, so an empty section always means
  "forgot", never "nothing to say".
- `## Lifecycle` goes right after `## Business rules` and is required when the feature owns an
  entity with a status (see DOC-DIA-05).
- `## Notes` (ADR links, known limitations) is optional and goes last. No other headings.

## DOC-FEAT-03 Short, and no duplication

- The README SHOULD fit on one screen (about 60 lines). Longer explanations go in `docs/` or an
  ADR, linked from `## Notes`.
- `## Public API` lists names and one line each. Parameters and behaviour stay in doc comments
  ([code documentation](code-documentation.md)).

## DOC-FEAT-04 Business rules are numbered and tested

Each business rule has a number that never changes once published; removed rules are marked
`(removed)`, not renumbered. Tests SHOULD name the rule they cover, e.g.
`rejects an order without items (rule 1)`.

## DOC-FEAT-05 Updated on the same branch

A change to a feature's public API, business rules, data or dependencies MUST update its README on
the same branch (QUAL-REV-01).

## DOC-FEAT-06 Enforced in CI

`guide check` ([Enforcement](index.md#enforcement)) fails when a feature has no README, a
required heading is missing or out of order, or a required section is empty or still the
template's placeholder.

It finds the features by the app's choices in `project.yml`:

| App | Where its features are |
|---|---|
| Every app | The folders in each `features/` folder, except in tests |
| `architecture: flutter-mvvm` | Also the folders in `lib/ui/` |
| `stack: spring-boot` | The packages next to `Application.java`; with `domain: ddd`, the packages inside each context |

Folders called `config`, `shared` or `core`, or starting with `_` or `.`, are not features.

## Example

```markdown
# Orders

Lets customers place, track and cancel orders.

## Responsibilities

- Order lifecycle: placed, paid, shipped, cancelled.
- Order history for customers.

Not responsible for: payment (payments feature), stock levels (inventory feature).

## Public API

| Name | Kind | Purpose |
|---|---|---|
| `OrdersApi.place` | Service | Places an order |
| `OrdersApi.cancel` | Service | Cancels an order that hasn't shipped |
| `OrderPlacedEvent` | Event | Published after an order is stored |

## Business rules

1. An order has at least one item, and every quantity is positive.
2. Only orders that haven't shipped can be cancelled.
3. Prices are copied into the order when it's placed; later price changes don't affect it.

## Data

- `orders`, `order_items` tables.

Personal data: the customer's name, email and delivery address, to deliver the order and send
updates; kept for 2 years after delivery, then anonymized.

## Dependencies

- **products** feature: checks that products exist and reads their prices (rule 3).
- Publishes `OrderPlacedEvent`; the payments feature listens to it.
```
