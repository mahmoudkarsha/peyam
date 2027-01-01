# Flutter MVVM Architecture

Part of [Design and Architecture](../index.md). Declared as
`architecture: flutter-mvvm` ([DES-ARCH-01](../index.md)).

**For:** `mobile` apps built with Flutter. Follows the Flutter team's
[app architecture guide](https://docs.flutter.dev/app-architecture) and its Compass sample app.

**Stack file:** [Flutter](flutter.md)

**Pick it over `feature-layered` when** several screens share the same data, such as a user
profile or a cart shown on many screens. Repositories are app-wide here, not owned by one
feature.

## DES-MVVM-01 Folders

The UI is grouped by feature, and the data layer by type, as in Flutter's guide:

```
lib/
├── main.dart                     # production entry point
├── main_development.dart         # entry point with local or fake data
├── config/                       # environment and dependency setup
├── l10n/                         # translations; only ui/ uses them
├── routing/                      # router.dart, app_layout.dart, and routes.dart with the names, which ui/ may use
├── shared/                       # app-wide helpers without widgets: errors/, http/, lists/ (the guide's utils/, STR-09)
├── ui/
│   ├── core/
│   │   ├── ui/                   # shared widgets: app_screen, app_form
│   │   └── themes/               # the look (FLUTTER-UI-01)
│   └── <feature>/                # one folder per screen or flow
│       ├── README.md
│       ├── view_models/
│       │   └── <feature>_view_model.dart
│       └── widgets/
│           ├── <feature>_screen.dart
│           └── <other widgets>
├── domain/
│   ├── models/                   # the app's data types, used by data and ui
│   └── use_cases/                # optional (DES-MVVM-04)
└── data/
    ├── repositories/
    │   └── <thing>/
    │       ├── <thing>_repository.dart          # abstract interface class
    │       ├── <thing>_repository_remote.dart   # real implementation
    │       └── <thing>_repository_local.dart    # local or fake implementation
    ├── services/                 # one per external source: API client, local storage, platform
    └── model/                    # API models (DTOs) the services read and write
```

- **DES-MVVM-01a** A feature is a folder under `ui/`. There is no `features/` folder; the feature
  README lives in `ui/<feature>/` (DOC-FEAT-01).
- **DES-MVVM-01b** Each feature has one view model per screen, and each screen one view model.

## DES-MVVM-02 Roles

| Piece | Job | MUST NOT |
|---|---|---|
| View (`widgets/`) | Shows state, forwards user actions to its view model | Hold business logic or call repositories |
| View model (`view_models/`) | Holds the screen's state, turns domain models into what the view shows, runs user actions | Import widgets; know about other screens |
| Use case (`domain/use_cases/`) | Combines several repositories for one action | Hold state |
| Repository (`data/repositories/`) | Source of truth for one kind of data: caching, retries, mapping API models to domain models | Know about the UI |
| Service (`data/services/`) | Wraps one external source; no state, no logic. For our own API, that is the [generated client](../../../rules/api/generated-clients.md) and its provider | Call repositories |
| Domain model (`domain/models/`) | Immutable data type | Import Flutter, Riverpod or HTTP packages |
| API model (`data/model/`, or the generated client's) | The API's shape, for services and repositories only | Reach the UI |

## DES-MVVM-03 Who may import what

```mermaid
flowchart TD
  view[View] --> vm[View model]
  vm --> uc[Use case]
  vm --> repo[Repository]
  uc --> repo
  repo --> svc[Service]
  svc --> api[API model]
  repo --> api
  view & vm & uc & repo --> dm[Domain model]
```

- **DES-MVVM-03a** A view imports only its own feature's view model and widgets, `ui/core/`,
  domain models, translations (`l10n/`), route names (`routing/routes.dart`) and `shared/`.
- **DES-MVVM-03b** A view model imports repositories, use cases, domain models and `shared/`. It
  never imports widgets (`package:material_ui`, `package:cupertino_ui`, `package:flutter/widgets.dart`) or
  another feature's view model.
- **DES-MVVM-03c** A repository never imports another repository. When an action needs two,
  a use case combines them.
- **DES-MVVM-03d** API models never reach the UI. Repositories map them to domain models.
- **DES-MVVM-03e** Only the entry points, `config/` and `routing/` import the wiring.

## DES-MVVM-04 Use cases only when needed

Flutter's guide makes the domain layer optional. A view model calls repositories directly.
Add a use case when an action combines several repositories or the same logic appears in two
view models. Don't route every call through a use case.

## DES-MVVM-05 Enforcement

An architecture test that reads `lib/` imports ([FLUTTER-MVVM-04](flutter.md)).
