import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/ui/core/themes/app_colors.dart';
import 'package:mobile/ui/core/themes/app_theme.dart';

/// How far apart two colours are, from 1 (the same) to 21 (WCAG 2.2, 1.4.3).
double contrast(Color a, Color b) {
  final (one, two) = (a.computeLuminance(), b.computeLuminance());
  return one > two ? (one + 0.05) / (two + 0.05) : (two + 0.05) / (one + 0.05);
}

/// Every colour with the text that stands on it. A new pair gets a line here
/// (FLUTTER-UI-05).
Map<String, (Color, Color)> pairs(ThemeData theme) {
  final colors = theme.colorScheme;
  final status = theme.extension<StatusColors>()!;
  return {
    'primary': (colors.primary, colors.onPrimary),
    'primaryContainer': (colors.primaryContainer, colors.onPrimaryContainer),
    'secondaryContainer': (
      colors.secondaryContainer,
      colors.onSecondaryContainer,
    ),
    'error': (colors.error, colors.onError),
    'errorContainer': (colors.errorContainer, colors.onErrorContainer),
    'surface': (colors.surface, colors.onSurface),
    'quiet text': (colors.surface, colors.onSurfaceVariant),
    'link': (colors.surface, colors.primary),
    'error text': (colors.surface, colors.error),
    'success': (status.success, status.onSuccess),
    'success text': (colors.surface, status.success),
    'warning': (status.warning, status.onWarning),
    'warning text': (colors.surface, status.warning),
  };
}

void main() {
  for (final brightness in Brightness.values) {
    final theme = appTheme(brightness);
    for (final MapEntry(key: name, value: (background, text)) in pairs(
      theme,
    ).entries) {
      test('$name can be read in ${brightness.name}', () {
        expect(contrast(background, text), greaterThanOrEqualTo(4.5));
      });
    }
  }
}
