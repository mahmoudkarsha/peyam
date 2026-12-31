import 'package:material_ui/material_ui.dart';

import 'app_colors.dart';
import 'app_sizes.dart';

/// The app's font. Its files are in `assets/fonts/`, listed in `pubspec.yaml`
/// (FLUTTER-UI-04).
const _font = 'Roboto';

/// How the whole app looks, in light or dark. The only place that styles
/// Material's widgets (FLUTTER-UI-02).
ThemeData appTheme(Brightness brightness) {
  final colors = appColorScheme(brightness);
  final theme = ThemeData(colorScheme: colors, fontFamily: _font);
  final corners = RoundedRectangleBorder(
    borderRadius: BorderRadius.circular(Sizes.corner),
  );
  const buttonSize = Size(64, Sizes.touchTarget);

  return theme.copyWith(
    extensions: [StatusColors.of(brightness)],
    textTheme: _texts(theme.textTheme),
    scaffoldBackgroundColor: colors.surface,
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(minimumSize: buttonSize, shape: corners),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(minimumSize: buttonSize, shape: corners),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(minimumSize: buttonSize, shape: corners),
    ),
    inputDecorationTheme: InputDecorationThemeData(
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(Sizes.corner),
      ),
      helperMaxLines: 3,
      errorMaxLines: 5,
    ),
    cardTheme: CardThemeData(
      elevation: 0,
      color: colors.surfaceContainerLow,
      shape: corners,
    ),
    snackBarTheme: const SnackBarThemeData(behavior: SnackBarBehavior.floating),
  );
}

/// The sizes and weights of texts. What isn't changed here is Material's own.
TextTheme _texts(TextTheme texts) => texts.copyWith(
  titleLarge: texts.titleLarge?.copyWith(fontWeight: FontWeight.w500),
  titleMedium: texts.titleMedium?.copyWith(fontWeight: FontWeight.w500),
);

/// Short ways to the theme: `context.colors.primary`,
/// `context.texts.titleLarge`.
extension ThemeOfContext on BuildContext {
  /// The colours that Material knows.
  ColorScheme get colors => Theme.of(this).colorScheme;

  /// The colours that Material lacks: success and warning.
  StatusColors get statusColors => Theme.of(this).extension<StatusColors>()!;

  /// The styles of texts.
  TextTheme get texts => Theme.of(this).textTheme;
}
