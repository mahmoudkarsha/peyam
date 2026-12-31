import 'package:material_ui/material_ui.dart';

import 'app_colors.dart';
import 'app_sizes.dart';

/// IBM Plex Sans for Latin letters (Kurmanji and Turkish included), Noto Sans
/// Arabic for Arabic. The files are in `assets/fonts/`.
const _font = 'IBM Plex Sans';
const _fallback = ['Noto Sans Arabic'];

/// How the whole app looks, in light or dark. The only place that styles
/// Material's widgets (FLUTTER-UI-02). Arabic sits on taller lines.
ThemeData appTheme(Brightness brightness, {bool isArabic = false}) {
  final colors = appColorScheme(brightness);
  final theme = ThemeData(
    colorScheme: colors,
    fontFamily: _font,
    fontFamilyFallback: _fallback,
  );
  final corners = RoundedRectangleBorder(
    borderRadius: BorderRadius.circular(Sizes.corner),
  );
  final field = OutlineInputBorder(
    borderRadius: BorderRadius.circular(Sizes.corner),
    borderSide: BorderSide(color: colors.outline),
  );
  const buttonSize = Size(64, Sizes.touchTarget);
  final texts = _texts(theme.textTheme, colors, isArabic: isArabic);

  return theme.copyWith(
    extensions: [StatusColors.of(brightness)],
    textTheme: texts,
    scaffoldBackgroundColor: colors.surface,
    appBarTheme: AppBarThemeData(
      backgroundColor: colors.surface,
      scrolledUnderElevation: 0,
      titleTextStyle: texts.titleLarge,
    ),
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
      filled: true,
      fillColor: colors.surfaceContainerLow,
      border: field,
      enabledBorder: field,
      helperMaxLines: 3,
      errorMaxLines: 5,
    ),
    cardTheme: CardThemeData(
      elevation: 0,
      margin: EdgeInsets.zero,
      color: colors.surfaceContainerLow,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(Sizes.cardCorner),
        side: BorderSide(color: colors.outlineVariant),
      ),
    ),
    dividerTheme: DividerThemeData(color: colors.outlineVariant),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: colors.surfaceContainer,
      indicatorColor: colors.secondaryContainer,
    ),
    snackBarTheme: const SnackBarThemeData(behavior: SnackBarBehavior.floating),
  );
}

/// The web app's small, calm type scale.
TextTheme _texts(
  TextTheme texts,
  ColorScheme colors, {
  required bool isArabic,
}) {
  TextStyle? style(TextStyle? base, double size, FontWeight weight) =>
      base?.copyWith(
        fontSize: size,
        fontWeight: weight,
        height: isArabic ? 1.5 : 1.4,
        letterSpacing: 0,
        color: colors.onSurface,
      );

  return texts.copyWith(
    headlineSmall: style(texts.headlineSmall, 24, FontWeight.w600),
    titleLarge: style(texts.titleLarge, 18, FontWeight.w600),
    titleMedium: style(texts.titleMedium, 16, FontWeight.w600),
    bodyLarge: style(texts.bodyLarge, 15, FontWeight.w400),
    bodyMedium: style(texts.bodyMedium, 14, FontWeight.w400),
    bodySmall: style(texts.bodySmall, 13, FontWeight.w400),
    labelLarge: style(texts.labelLarge, 14, FontWeight.w500),
  );
}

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
