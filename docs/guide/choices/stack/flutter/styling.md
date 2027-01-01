# Flutter: styling

For every mobile app. Goes with the [Flutter stack](index.md). What is on the screens: [screens](screens.md), [forms](forms.md) and
[lists](lists.md).

## How it works

The look of an app is a small number of decisions (which blue, how round, which font) that are used in hundreds of places. When every screen makes
them again, no two buttons match, and a new brand colour means searching the whole code. So the decisions are made once, in one folder, and every
screen only uses their **names**.

Flutter has a place for this: the **theme**. It is an object at the top of the app, and every widget below looks there for its colours.

```mermaid
flowchart LR
  design["DESIGN.md<br/>when to use what"] -.-> theme
  brand["one brand colour"] --> theme["theme/<br/>the values, for light and dark"]
  theme --> material["Material's widgets<br/>FilledButton, Card, ListTile"]
  theme --> parts["components/<br/>AppScreen, AppForm, PagedListView"]
  theme --> features
  material --> features["features/<br/>arrange the parts on a screen"]
  parts --> features
```

| Question | Answered in | By |
|---|---|---|
| What is the exact blue? | `theme/app_colors.dart` | The names `primary`, `error`, `success` |
| What does a button look like? | `theme/app_theme.dart` | `filledButtonTheme`, once for all buttons |
| How much space is between two fields? | `theme/app_sizes.dart` | `Space.m` |
| Which button do I use here? | `DESIGN.md` | "At most one `FilledButton` on a screen" |
| Where does it stand on this screen? | The feature | `Column`, `Padding`, `spacing` |

You choose **one colour**, the brand's. Material 3 calculates the others from it (`ColorScheme.fromSeed`), about 40 for light and as many for dark, in
pairs: `primary` is a background, and `onPrimary` is the text that can be read on it. Change that one colour, and every button, link and
selected row follows.

## FLUTTER-UI-01 One folder decides the look

```
lib/shared/ui/                       # flutter-mvvm: lib/ui/core/
├── theme/                           #               themes/
│   ├── app_theme.dart               # ThemeData for light and dark; how each of Material's widgets looks
│   ├── app_colors.dart              # the colours
│   ├── app_sizes.dart               # spaces, corners, widths
│   └── theme_mode_controller.dart   # light, dark, or as the phone
└── components/                      #               ui/
    └── app_screen.dart …            # widgets that several features use
```

- **FLUTTER-UI-01a** A widget that only one feature uses stays in that feature. It moves here when a second feature needs it (STR-09a).
- **FLUTTER-UI-01b** Nothing in this folder knows a feature: a `StatusBadge` takes a label and a colour, never an `Order`.
- **FLUTTER-UI-01c** Only `presentation/` uses this folder (flutter-mvvm: only views). `domain/`, `data/` and view models know nothing about the look.

## FLUTTER-UI-02 The theme has every value

- **FLUTTER-UI-02a** Colours are Material's roles in `ColorScheme`. What Material lacks is in `StatusColors`, a `ThemeExtension`: `success` and
  `warning`. The names say what a colour is **for**. `blue` is wrong on the day the brand turns green.
- **FLUTTER-UI-02b** A new colour gets a value for light and for dark, a partner for the text on it (`onSuccess`), a line in the
  [theme's test](templates/test/shared/ui/theme/app_theme_test.dart) and a line in `DESIGN.md`.
- **FLUTTER-UI-02c** How Material's widgets look is decided in `appTheme`, with their component themes (`filledButtonTheme`, `cardTheme`, …). There is
  no `MyButton` that only gives a `FilledButton` other corners.
- **FLUTTER-UI-02d** Texts use Material's styles: `titleLarge`, `bodyMedium`. Their size, weight and line height are changed in `appTheme` only.
- **FLUTTER-UI-02e** Spaces and sizes are constants in `Space` and `Sizes`. They are the same in light and dark, so they aren't in the theme, and widgets that
  use them can be `const`.

## FLUTTER-UI-03 Code uses names, never values

| ✅ | ❌ | Why |
|---|---|---|
| `context.colors.primary` | `Colors.blue`, `Color(0xFF0B57D0)` | Nobody finds it when the look changes, and it stays the same in the dark |
| `context.colors.surface` | `Colors.white` | A white box in the dark theme |
| `context.statusColors.success` | `Colors.green` | Can't be read on every background |
| `context.texts.titleMedium` | `TextStyle(fontSize: 17)` | A text size of its own |
| `context.texts.bodyMedium?.copyWith(color: context.colors.error)` | `TextStyle(color: …)` | Loses the size, the line height and the font |
| `EdgeInsets.all(Space.m)` | `EdgeInsets.all(15)` | Every screen has slightly other spaces |

- **FLUTTER-UI-03a** `context.colors`, `context.statusColors` and `context.texts` are short for `Theme.of(context)…`, from `app_theme.dart`.
- **FLUTTER-UI-03b** `Colors.transparent` is fine: it isn't a colour.
- **FLUTTER-UI-03c** Features arrange widgets and don't restyle them: no `styleFrom` with other corners or colours. When a button has to look different
  in general, that is changed in the theme.

`guide check` reports colours, `TextStyle(…)` and `fontSize:` in `lib/` outside the theme's folder. Spaces and restyled widgets are checked in review.

## FLUTTER-UI-04 Fonts are in the app

```yaml
# pubspec.yaml
flutter:
  fonts:
    - family: Roboto
      fonts:
        - asset: assets/fonts/roboto-regular.ttf
        - asset: assets/fonts/roboto-medium.ttf
          weight: 500
        - asset: assets/fonts/roboto-bold.ttf
          weight: 700
```

- **FLUTTER-UI-04a** The files are in `assets/fonts/`, with their licence, one for each weight that is used. The family's name is in one place in the
  code: `_font` in `app_theme.dart`.
- **FLUTTER-UI-04b** Fonts are never downloaded while the app runs, which the package `google_fonts` does by default. Without a connection the
  app would look different, and Google would see every user's IP address.
- **FLUTTER-UI-04c** The app sets a font even if it is a plain one. Otherwise it is Roboto on Android and San Francisco on an iPhone, and
  texts break differently on the two.

## FLUTTER-UI-05 Light and dark

- **FLUTTER-UI-05a** Every app has both. It follows the phone, and the settings screen offers "as the phone", "light" and "dark".
- **FLUTTER-UI-05b** The choice is remembered with `shared_preferences`, by `ThemeModeController`. `main()` opens the store **before** the first
  frame. Loaded later, a dark app would first flash white.
- **FLUTTER-UI-05c** Text has a contrast of at least 4.5 : 1 to what is behind it, in both (WCAG AA). The theme's test calculates it for every pair of colours.

```dart
// lib/main.dart
Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final settings = await openSettingsStore();
  runApp(
    ProviderScope(
      retry: retryFailedLoad, // FLUTTER-SCREEN-05
      overrides: [settingsStoreProvider.overrideWithValue(settings)],
      child: const App(),
    ),
  );
}

// lib/app/app.dart, in MaterialApp.router(…)
theme: appTheme(Brightness.light),
darkTheme: appTheme(Brightness.dark),
themeMode: ref.watch(themeModeProvider),
```

## FLUTTER-UI-06 `DESIGN.md` says when to use what

Without it, the next person or AI agent sees three kinds of button and has to guess. The file follows the open
[DESIGN.md format](https://github.com/google-labs-code/design.md), like that of web apps. The format is still marked *alpha*.

- **FLUTTER-UI-06a** It is directly in the app's folder. The [template](templates/DESIGN.md) has the parts: Overview, Colors, Typography, Layout, Shapes,
  Components, Do's and Don'ts. A prototype doesn't need it.
- **FLUTTER-UI-06b** It **names** colours and sizes and never repeats their values. Otherwise every colour is in two files, and one day they differ.
- **FLUTTER-UI-06c** It is read before a screen is built or changed, and updated in the same commit as a new colour or component.

## FLUTTER-UI-07 Looks the same everywhere, behaves like the phone

An iPhone and an Android phone show the same design: Material, with our theme. Only what a hand or an eye has learned on its own phone follows the phone:

| Follows the phone | How |
|---|---|
| Swiping back, how scrolling ends, selecting text | Flutter does it by itself |
| Switches, checkboxes, spinners, short questions | The `.adaptive` constructor: `Switch.adaptive`, `showAdaptiveDialog` with `AlertDialog.adaptive` |

- **FLUTTER-UI-07a** Features never ask `Platform.isIOS`, and don't use Cupertino's widgets. Building every screen twice doubles the work and the mistakes.
- **FLUTTER-UI-07b** An app that must feel like it was made by Apple is a different product. It writes an ADR.

## Enforcement

| Check | Where |
|---|---|
| The theme is there; no colours and text styles outside it; `DESIGN.md` has its parts and no values | `guide check` (FLUTTER-UI-01, 03, 06) |
| Contrast of every pair of colours, in both themes | [app_theme_test.dart](templates/test/shared/ui/theme/app_theme_test.dart) (FLUTTER-UI-05c) |
| Who may import the folder | The architecture test (FLUTTER-FLAY-03, FLUTTER-MVVM-04) |
| Spaces, restyled widgets, and whether a screen follows `DESIGN.md` | Review |

No lint does this well enough yet. `flutter_lints` and `very_good_analysis` have no rule about colours. The plugin `design_token_lints` finds them, but in
December 2026 it is a few weeks old and has one author, so the guide's own check is used.

## Templates

| File | Copied to | What it does |
|---|---|---|
| [app_theme.dart](templates/lib/shared/ui/theme/app_theme.dart) | `lib/shared/ui/theme/` | The `ThemeData`, and `context.colors` |
| [app_colors.dart](templates/lib/shared/ui/theme/app_colors.dart) | `lib/shared/ui/theme/` | The brand's colour, success, warning |
| [app_sizes.dart](templates/lib/shared/ui/theme/app_sizes.dart) | `lib/shared/ui/theme/` | Spaces and sizes |
| [theme_mode_controller.dart](templates/lib/shared/ui/theme/theme_mode_controller.dart) | `lib/shared/ui/theme/` | Light or dark, remembered |
| [app_theme_test.dart](templates/test/shared/ui/theme/app_theme_test.dart) | `test/shared/ui/theme/` | Calculates the contrasts |
| [DESIGN.md](templates/DESIGN.md) | The app's folder | When to use what |

*Tested with Flutter 3.47 and material_ui 1.14, with widget tests: following the phone, choosing, and remembering after a restart; the contrasts of 13
pairs in both themes. Not tried: a real iPhone or Android phone, and the first frame of a real start.*
