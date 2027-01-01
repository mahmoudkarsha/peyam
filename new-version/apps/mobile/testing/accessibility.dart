import 'package:flutter_test/flutter_test.dart';

/// Checks what is on the screen now with Flutter's own guidelines: touch
/// targets of 48, a name for everything that can be tapped, and contrast. Then
/// once more with texts of twice the size, where nothing may overflow
/// (FLUTTER-A11Y-07).
///
/// Call it in a widget test of every screen, in light and in dark.
Future<void> expectAccessible(WidgetTester tester) async {
  final semantics = tester.ensureSemantics();
  final sizes = tester.platformDispatcher;
  try {
    await _expectGuidelines(tester);
    sizes.textScaleFactorTestValue = 2;
    await tester.pumpAndSettle();
    // An overflow fails the test by itself.
    await _expectGuidelines(tester);
  } finally {
    sizes.clearTextScaleFactorTestValue();
    semantics.dispose();
  }
}

Future<void> _expectGuidelines(WidgetTester tester) async {
  for (final guideline in [
    androidTapTargetGuideline,
    labeledTapTargetGuideline,
    textContrastGuideline,
  ]) {
    await expectLater(tester, meetsGuideline(guideline));
  }
}
