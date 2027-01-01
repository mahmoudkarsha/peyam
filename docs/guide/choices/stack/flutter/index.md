# Stack: Flutter (Dart)

State management is **Riverpod**. Applies on top of the general rules in
[rules/structure](../../../rules/structure/index.md).

**Everything about Flutter**

| Page | What it answers |
|---|---|
| This page | Where files go, setting up, doc comments, libraries, tests |
| [Styling](styling.md) | Colours, the theme, fonts, light and dark, `DESIGN.md` |
| [Screens](screens.md) | Layouts, routes, going back, the states of a screen |
| [Forms](forms.md) | Checking input, showing errors, saving once |
| [Lists](lists.md) | The next page, refreshing, filters, search |
| [Accessibility](accessibility.md) | Screen readers, large text, touch targets, contrast |
| `templates/` | The shared code that these pages use, ready to copy |

What belongs to another choice or topic stays there:

| Page | What it answers |
|---|---|
| Feature-layered in Flutter, [Flutter MVVM](../../architecture/flutter-mvvm/flutter.md) | The layers inside a feature, and who may import whom |
| [Generated clients](../../../rules/api/generated-clients.md) | Calling the API |
| [Frontend errors](../../observability/telemetry/frontend-errors.md) | Reporting crashes |

Styling, screens, forms, lists and accessibility are for mobile apps. A Dart or Flutter package needs only this page.

## 1. Folder structure

```
mobile/
├── lib/
│   ├── main.dart                               # runApp(ProviderScope(child: App()))
│   ├── app/
│   │   ├── app.dart                            # MaterialApp.router
│   │   ├── router.dart                         # all routes; imports screens from feature barrels
│   │   ├── layouts/                            # app_layout: the bar or rail that stays while screens change
│   │   └── env.dart                            # build-time config (--dart-define)
│   ├── shared/
│   │   ├── ui/                                 # everything about the look (FLUTTER-UI-01)
│   │   │   ├── theme/                          #   colours, text styles, spaces, light and dark
│   │   │   └── components/                     #   widgets used by 2+ features
│   │   ├── http/                               # HTTP client and its provider, interceptors
│   │   ├── errors/                             # ApiError, the generated error codes
│   │   ├── lists/                              # lists with pages
│   │   └── extensions/
│   ├── features/                               # feature-layered; flutter-mvvm uses ui/, domain/, data/
│   │   └── orders/                             # inside: set by the architecture (below)
│   └── l10n/                                   # .arb translation files
├── testing/                                    # fakes and helpers for tests (TEST-STR-04)
├── test/                                       # mirrors lib/
│   └── features/orders/
│       ├── domain/order_test.dart
│       └── presentation/orders_screen_test.dart
├── integration_test/                           # full-app tests on a device or emulator
├── assets/
│   ├── images/
│   └── fonts/
├── config/production.json                     # settings that are built in (DEP-APK-03)
├── store/                                     # texts and pictures for the app stores (DEP-STORE-02)
├── DESIGN.md                                  # when to use which colour and widget (FLUTTER-UI-06)
├── analysis_options.yaml
├── l10n.yaml                                  # where the translations are
└── pubspec.yaml
```

Inside each feature, the folders come from the app's architecture ([DES-ARCH-01](../../architecture/index.md)):
feature-layered, or
[flutter-mvvm](../../architecture/flutter-mvvm/index.md), which replaces `features/` with its own folders and `app/` with `config/` and `routing/`. The rules below that are marked
*(feature-layered)* have their counterpart on the flutter-mvvm page.

### Rules

- **FLUTTER-STR-01** `main.dart` only wraps the app in `ProviderScope` and starts it. Routing lives
  in `app/router.dart` (flutter-mvvm: `routing/router.dart`).
- **FLUTTER-STR-02** *(feature-layered)* Each feature has a barrel file named after the feature (`orders.dart`) at its
  root. Other features and `app/router.dart` import only that file.
- **FLUTTER-STR-03** A provider is declared in the same file as the thing it provides: a repository
  provider in its repository file, a controller provider in its controller file. There is no
  `providers/` folder.
- **FLUTTER-STR-04** Repository interfaces are `abstract interface class`. The provider returns the implementation, typed as the
  interface.
- **FLUTTER-STR-05** Screens and widgets never call the API client directly. They watch controllers, view models or providers,
  which use the repository.
- **FLUTTER-STR-06** `domain/` imports neither Flutter (`package:flutter`, `package:material_ui`) nor HTTP or JSON packages:
  pure Dart only.
- **FLUTTER-STR-07** Generated files (`*.g.dart`, `*.freezed.dart`) sit next to their source file
  and are committed, so a fresh clone builds without running `build_runner`.
- **FLUTTER-STR-08** Tests follow [rules/testing](../../../rules/testing/structure-and-naming.md): unit and widget tests mirror `lib/` under
  `test/`; integration tests go in `test/integration/<feature>/` with `@Tags(['integration'])`;
  full-app flows go in `integration_test/`.

### Naming

| Thing | Convention | Example |
|---|---|---|
| Folders and files | snake_case; singular entity, plural feature (STYLE-NAME-08) | `order_history/`, `orders_screen.dart` |
| Classes, enums, typedefs | PascalCase | `OrdersScreen`, `OrderStatus` |
| Variables, functions, providers | lowerCamelCase | `orderRepositoryProvider` |
| Screens | `<what it shows>_screen.dart` | `orders_screen.dart` |
| Controllers | `<screen>_controller.dart` | `orders_controller.dart` |
| Tests | `<file>_test.dart` | `orders_screen_test.dart` |
| Imports | `package:` imports, not relative paths across features | `import 'package:myapp/features/orders/orders.dart';` |

### Enforcement

- **FLUTTER-STR-09** Lints come from `analysis_options.yaml` ([QUAL-LINT-01](../../../rules/code-quality/linting.md)) plus
  `riverpod_lint`. No standard Dart tool enforces layer boundaries yet, so a test in
  `test/architecture_test.dart` scans `lib/` imports and fails when the architecture's rules are
  broken. It is copied from the guide's templates: FLUTTER-FLAY-03
  or [FLUTTER-MVVM-04](../../architecture/flutter-mvvm/flutter.md).

## 2. Code documentation

Effective Dart (the official Dart style), following the rules in
[rules/documentation/code-documentation.md](../../../rules/documentation/code-documentation.md).

- **FLUTTER-DOC-01** Use `///`, never `/** */`.
- **FLUTTER-DOC-02** No `@param` or `@return` tags. Parameters, return values and errors are
  described in prose, naming them in square brackets: `[items]`, `[OrderNotFoundException]`.
- **FLUTTER-DOC-03** Widgets document their constructor arguments on the matching `final`
  fields, as the Flutter framework does.

```dart
/// Places and cancels orders.
///
/// Owns the order lifecycle. Payment is handled by the payments feature.
class OrdersController extends AsyncNotifier<List<Order>> {
  /// Places an order for the current customer.
  ///
  /// [items] must contain at least one item with a positive quantity.
  /// Throws a [ProductNotFoundException] if an item's product doesn't exist.
  Future<Order> place(List<OrderItemInput> items) async { … }
}

/// Shows one order with its status and total.
class OrderTile extends StatelessWidget {
  const OrderTile({super.key, required this.order, this.onTap});

  /// The order to show.
  final Order order;

  /// Called when the tile is tapped; the tile is not tappable when null.
  final VoidCallback? onTap;
}
```

**Enforcement (FLUTTER-DOC-04):** lints `public_member_api_docs`, `slash_for_doc_comments` and
`comment_references` in [`analysis_options.yaml`](templates/analysis_options.yaml), run by `dart analyze --fatal-infos` in CI.
`flutter analyze` isn't enough: it doesn't show what plugins such as `riverpod_lint` find.

## 3. Libraries

Riverpod, go_router, dio, freezed, Material (`material_ui`): see [rules/tech-stack](../../../rules/tech-stack/libraries.md).

- **FLUTTER-LIB-01** Material comes from the package `material_ui`: `import 'package:material_ui/material_ui.dart';`. Flutter moved it out
  of the SDK. The old `package:flutter/material.dart` gets no changes any more and is deprecated since Flutter 3.50, and go_router 18 already
  uses the new one. The two don't mix: a theme from one isn't found by a widget of the other.
- **FLUTTER-LIB-02** `MaterialApp` gets `localizationsDelegates: const [AppLocalizations.delegate, ...GlobalMaterialLocalizations.delegates]`. The
  ready-made list `AppLocalizations.localizationsDelegates` still has the old package's texts before Flutter 3.50.2.

### Setting up a mobile app

```bash
flutter create --org com.example --platforms android,ios apps/mobile
cp -r docs/guide/choices/stack/flutter/templates/. apps/mobile/
cd apps/mobile
find lib test testing -name '*.dart' -exec sed -i 's|package:shop/|package:mobile/|' {} +     # the name in pubspec.yaml
flutter pub add material_ui go_router flutter_riverpod dio shared_preferences intl 'flutter_localizations:{"sdk":"flutter"}'
dart fix --apply --code=migrate_design_widgets                        # when flutter create still made the old import
```

Rename the imports **before** `dart fix`. It adds a package for every import that it doesn't know, and pub.dev has a package `shop` by somebody else.

With `flutter-mvvm`, move the folders to that architecture's places, and change the imports:

| From | To |
|---|---|
| `lib/shared/ui/theme/` | `lib/ui/core/themes/` |
| `lib/shared/ui/components/` | `lib/ui/core/ui/` |
| `lib/app/layouts/app_layout.dart` | `lib/routing/app_layout.dart` |
| `test/shared/ui/theme/` | `test/ui/core/themes/` |

```bash
find lib test testing -name '*.dart' -exec sed -i 's|/shared/ui/theme/|/ui/core/themes/|; s|/shared/ui/components/|/ui/core/ui/|' {} +
```

Then `pubspec.yaml` gets `generate: true` and the fonts ([FLUTTER-UI-04](styling.md)) under `flutter:`, and the
[error codes](../../../rules/api/errors.md) are generated. Each page has the table of its templates.

| Template | Copied to | What it is |
|---|---|---|
| [analysis_options.yaml](templates/analysis_options.yaml) | The app's folder | The linter's rules |
| [l10n.yaml](templates/l10n.yaml) | The app's folder | Where the translations are |
| [app_en.arb](templates/lib/l10n/app_en.arb) | `lib/l10n/` | The texts of the shared widgets. Each language needs its own copy |

## 4. Testing

Structure, names and commands: [rules/testing](../../../rules/testing/index.md). Tools: Flutter: [TEST-TOOL-06](../../../rules/testing/tools.md).

## 5. Patterns

Layers and patterns come from the app's architecture: feature-layered for Flutter or [flutter-mvvm](../../architecture/flutter-mvvm/flutter.md).

*Tested with Flutter 3.47, Riverpod 3.5, go_router 18.2, dio 5.11 and material_ui 1.14 in a sample app, once with each architecture, and the set-up above in a new app
with feature-layered. The commands ran in Git Bash. Flutter 3.50 wasn't tried: what is said about it comes from its documentation.*
