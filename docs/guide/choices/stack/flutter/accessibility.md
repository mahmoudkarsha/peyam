# Flutter: accessibility

For every mobile app. Goes with [styling](styling.md), [screens](screens.md) and [forms](forms.md).

## How it works

Not everyone sees the screen, reads small letters, or hits a small button. Phones help: a **screen reader** (TalkBack on Android, VoiceOver on an
iPhone) says aloud what is under the finger, and a setting makes all text larger. They can only help when the app tells them what is there.

Flutter paints every pixel itself, so the phone sees one picture. Next to it, Flutter builds a second tree for the phone, the **semantics tree**: "button,
New order", "text field, Quantity, 80, This is too large". Material's widgets fill it by themselves. What we have to add are names for things without
words, and what we have to avoid is breaking it with home-made buttons.

```mermaid
flowchart LR
  widgets["Widgets"] --> pixels["Pixels: for eyes"]
  widgets --> semantics["Semantics tree: names, roles, states"]
  semantics --> reader["TalkBack, VoiceOver"]
  semantics --> tests["meetsGuideline in our tests"]
```

The goal is **WCAG 2.2, level AA**, the same as for the web. In the EU, the law asks for it in many apps that sell to consumers. Much of it can be tested
automatically, and it helps everyone: large targets also help a thumb on a bus.

## FLUTTER-A11Y-01 Everything has a name

- **FLUTTER-A11Y-01a** A button with only an icon has a `tooltip`, translated like every text: `IconButton(tooltip: l10n.ordersNew, …)`. Screen readers say it.
- **FLUTTER-A11Y-01b** A picture that says something has a `semanticLabel`. One that is only decoration has `excludeFromSemantics: true`. An `Icon` next to its word
  needs nothing: without a label, it is silent.
- **FLUTTER-A11Y-01c** What can be tapped is one of Material's widgets: `ListTile`, `FilledButton`, `InkWell`. Never a `GestureDetector` around a
  `Text`: it isn't announced as a button, and shows nothing when it's touched.
- **FLUTTER-A11Y-01d** Swiping, holding and dragging are only shortcuts. The same action also has a button.

## FLUTTER-A11Y-02 Targets are at least 48 × 48

- **FLUTTER-A11Y-02a** Everything that can be tapped is at least 48 dp wide and high (`Sizes.touchTarget`). What is drawn may be smaller. The theme
  sets it for buttons, and Material's icon buttons and chips already have it.
- **FLUTTER-A11Y-02b** `MaterialTapTargetSize.shrinkWrap` and `VisualDensity.compact` aren't used.

## FLUTTER-A11Y-03 Text grows

Many people set larger text on their phone, up to twice the size.

- **FLUTTER-A11Y-03a** The app never switches it off or limits it: no `TextScaler.noScaling`, no `withClampedTextScaling`.
- **FLUTTER-A11Y-03b** Nothing that has text in it has a fixed `height`. Use padding, or a smallest height.
- **FLUTTER-A11Y-03c** Text in a `Row` is in an `Expanded` or `Flexible`, so it breaks instead of running out of the screen. Text that a user needs
  isn't cut off with "…".
- **FLUTTER-A11Y-03d** Every screen scrolls when its content doesn't fit, also a message in the middle of an empty one.

## FLUTTER-A11Y-04 Contrast, and never only colour

- **FLUTTER-A11Y-04a** Text has at least 4.5 : 1 to its background, in light and dark ([FLUTTER-UI-05](styling.md)). Colours from the theme, used with their partners, do.
- **FLUTTER-A11Y-04b** A state is never only a colour: "Shipped" has a word and an icon next to the green.

## FLUTTER-A11Y-05 Order and news

- **FLUTTER-A11Y-05a** Screen readers and the keyboard go through a screen in reading order. Build it in that order. `FocusTraversalOrder` and
  `Semantics(sortKey: …)` are repairs for when that is impossible.
- **FLUTTER-A11Y-05b** What appears by itself and matters is said aloud: `Semantics(liveRegion: true)`. `ErrorBox` and `MessageView` have it.
- **FLUTTER-A11Y-05c** After a refused form, the cursor is in the first wrong field ([FLUTTER-FORM-03](forms.md)).

## FLUTTER-A11Y-06 Movement can be switched off

- **FLUTTER-A11Y-06a** Animations are Flutter's own: page changes, `AnimatedOpacity`, `AnimationController`. When a user has switched off animations on
  Android, Flutter shortens them by itself.
- **FLUTTER-A11Y-06b** An animation that repeats, or a large movement of our own, checks both settings and stands still:
  `MediaQuery.disableAnimationsOf(context)`, and on an iPhone `View.of(context).platformDispatcher.accessibilityFeatures.reduceMotion`. Apple's "Reduce Motion" doesn't set the first one.
- **FLUTTER-A11Y-06c** Nothing blinks, and nothing moves for longer than five seconds without a way to stop it.

## FLUTTER-A11Y-07 Every screen is tested

[`expectAccessible`](templates/testing/accessibility.dart) checks what is on the screen with Flutter's own guidelines, then again with text of twice the size:

| Checked | With |
|---|---|
| Targets of 48 × 48 | `androidTapTargetGuideline` |
| Everything that can be tapped has a name | `labeledTapTargetGuideline` |
| Contrast of the text | `textContrastGuideline` |
| Nothing runs out of the screen at 200 % | An overflow fails a Flutter test by itself |

```dart
for (final mode in [ThemeMode.light, ThemeMode.dark]) {
  testWidgets('the order list can be used by everyone, ${mode.name}', (tester) async {
    await startApp(tester, address: '/orders', mode: mode); // the app's own helper, in testing/
    await expectAccessible(tester);
  });
}
```

- **FLUTTER-A11Y-07a** Each screen has this test, in light and dark, and each form also with its errors.
- **FLUTTER-A11Y-07b** Before a release, somebody goes through the most important journey with TalkBack or VoiceOver, without looking. Tests don't notice that a
  name makes no sense.

## Enforcement

`expectAccessible` covers 01a, 02a, 03 and 04a, for what is on the screen in the test. The rest is checked in review.

## Templates

| File | Copied to | What it does |
|---|---|---|
| [accessibility.dart](templates/testing/accessibility.dart) | `testing/` | The check above |

*Tested with Flutter 3.47: six screens of a sample app, in three window sizes (320, 390 and 1024 wide), in light and dark, and a form with errors. The check found each
mistake that we made on purpose: grey text, an icon without a name, a small target. Shorter animations were tested with Android's setting. Not tried: TalkBack, VoiceOver,
a hardware keyboard, and `reduceMotion` on an iPhone.*
