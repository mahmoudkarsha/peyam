# Architecture

**Choice, per app.** Setting: `architecture:` in [`project.yml`](../../project-file.md).
Default: `layered` for backends, libraries and command-line tools, `feature-layered` for frontends.
The chosen architecture sets the app's folders, layers and dependency directions.

## DES-ARCH-01 Every app declares its architecture

Each app and package in `project.yml` ([CLS-DECL-01](../../project-file.md))
states its `architecture`. Types that hold business code (`backend`, `library`, `cli`) also
state their `domain` model style ([domain models](../domain/index.md)):

```yaml
apps:
  apps/api:      { type: backend, stack: nestjs, architecture: layered, domain: rich, database: postgres }
  apps/billing:  { type: backend, stack: spring-boot, architecture: hexagonal, domain: ddd, database: postgres }
  apps/web:      { type: web, stack: react, architecture: feature-layered }
  apps/mobile:   { type: mobile, stack: flutter, architecture: flutter-mvvm }
  apps/docs:     { type: docs-site }
```

`docs-site` has no architecture. A `library` without business code (a UI kit, utilities, a
generated SDK) uses `architecture: none` and no domain. `guide check`
([CLS-DECL](../../project-file.md#enforcement)) rejects any combination the table below doesn't allow.

## DES-ARCH-02 The choices

| Architecture | Types | Allowed `domain` | Pick it when |
|---|---|---|---|
| `layered` | backend, library, cli | `rich`, `ddd` | **Default.** Real business rules, one database, a few external systems |
| [`hexagonal`](hexagonal/index.md) | backend, library, cli | `rich`, `ddd` | Many external systems (payments, email, queues, other APIs), or several entry points into the same use cases (HTTP and a queue and a CLI) |
| `clean` | backend, library, cli | `rich`, `ddd` | A long-lived core that must outlive its frameworks; one class per use case, with presenters |
| `vertical-slice` | backend | `simple` | Mostly CRUD: little logic shared between endpoints, rules are mostly input validation |
| [`feature-layered`](feature-layered/index.md) | web, mobile | — | **Default** for frontends |
| [`flutter-mvvm`](flutter-mvvm/index.md) | mobile | — | Several screens share the same data; follows Flutter's official architecture guide (views, view models, repositories, services) |
| `none` | library | — | No business code: UI kits, utilities, generated SDKs |

## DES-ARCH-03 How to choose

The developer or AI agent creating the app answers these questions in order and takes the first
match:

**Backend, library or CLI**

1. Is it mostly CRUD, with each endpoint standing on its own? → `vertical-slice`, `domain: simple`.
2. Must the core outlive its frameworks, or will each use case be its own class? → `clean`.
3. Does it talk to several external systems, or serve the same use cases through more than one
   entry point? → `hexagonal`.
4. Otherwise → `layered`.

Then the domain: `ddd` when the business has several areas whose words mean different things
(an "account" in billing vs in authentication), or rules that must hold across several entities at once.
Otherwise `rich`.

**Frontend:** `feature-layered`. A Flutter app MAY use `flutter-mvvm` instead.

## DES-ARCH-04 One architecture per app

Every feature in an app follows the app's architecture. Different apps in a monorepo MAY use
different ones.

## DES-ARCH-05 The choice is recorded

- **DES-ARCH-05a** The line under the title of the app's architecture doc (`docs/architecture.md`, from
  [the template](../../rules/documentation/templates/app-architecture.md)) names the architecture and
  domain style, with the same values as `project.yml`.
- **DES-ARCH-05b** Choosing anything other than a default (`layered` with `rich`, or
  `feature-layered`) needs an ADR in `docs/adr/` that names which question in DES-ARCH-03 led to it.
- **DES-ARCH-05c** Changing an existing app's architecture or domain style needs an ADR and a plan
  that moves every feature. Until the plan is done, the architecture doc says which features still use the
  old one.

## Files

Each architecture is a folder. Its `index.md` holds the rules for every stack, and one file per
stack holds that stack's folder tree, code examples and boundary-check config.

| Architecture | For types | Stacks |
|---|---|---|
| layered | backend, library, cli | NestJS, Spring Boot, FastAPI |
| [hexagonal](hexagonal/index.md) | backend, library, cli | [NestJS](hexagonal/nestjs.md), Spring Boot, FastAPI |
| clean | backend, library, cli | NestJS, Spring Boot, FastAPI |
| vertical-slice | backend | NestJS, Spring Boot, FastAPI |
| [feature-layered](feature-layered/index.md) | web, mobile | [React](feature-layered/react.md), Flutter |
| [flutter-mvvm](flutter-mvvm/index.md) | mobile | [Flutter](flutter-mvvm/flutter.md) |

## Rule IDs

| Rules | Form | Example |
|---|---|---|
| For every app | `DES-<AREA>-NN` | `DES-ARCH-02`, `DES-ERR-03` |
| One architecture, every stack | `DES-<ARCH>-NN` | `DES-LAY-02` |
| One architecture, one stack | `<STACK>-<ARCH>-NN` | `NEST-LAY-01`, `JAVA-LAY-01`, `PY-LAY-01` |

Architecture codes: `LAY` (layered), `HEX` (hexagonal), `CLEAN`, `VSA` (vertical slice),
`FLAY` (feature-layered), `MVVM` (flutter-mvvm), `DDD`.

## Templates

| File | Copied to | Rules |
|---|---|---|
| [feature_layered_architecture_test.dart](feature-layered/templates/flutter/feature_layered_architecture_test.dart) | The Flutter app's `test/` | `feature-layered` layer rules |
| [flutter_mvvm_architecture_test.dart](flutter-mvvm/templates/flutter/flutter_mvvm_architecture_test.dart) | The Flutter app's `test/` | `flutter-mvvm` layer rules |

## Enforcement

- **Folders and imports:** each stack file names the tool that checks the layer directions, with
  its config (STR-07d). The tool runs in `lint`, so it runs in the hook and in CI.
- **Declaration:** `guide check` validates the `architecture` and `domain` values in
  `project.yml` against DES-ARCH-02 ([enforcement](../../project-file.md#enforcement)).
- **The rest** is checked in review (QUAL-REV-03).
