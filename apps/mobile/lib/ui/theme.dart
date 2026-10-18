import 'package:flutter/material.dart';

/// Ledgerline design system (Penpot "Web App", board D00 Foundations), shared with
/// the web app's `styles/global.css`. The light theme is the design; the dark theme
/// is derived from the same scales.
abstract final class Ledger {
  static const ink900 = Color(0xFF101828);
  static const ink700 = Color(0xFF344054);
  static const ink600 = Color(0xFF475467);
  static const ink500 = Color(0xFF667085);
  static const ink400 = Color(0xFF98A2B3);
  static const ink300 = Color(0xFFD0D5DD);
  static const ink200 = Color(0xFFEAECF0);
  static const ink100 = Color(0xFFF2F4F7);
  static const ink50 = Color(0xFFF9FAFB);

  static const brand900 = Color(0xFF0B1F4D);
  static const brand800 = Color(0xFF132B66);
  static const brand700 = Color(0xFF1E40AF);
  static const brand600 = Color(0xFF2451D6);
  static const brand500 = Color(0xFF3B6CF0);
  static const brand200 = Color(0xFFB9CCFF);
  static const brand100 = Color(0xFFDCE6FF);
  static const brand50 = Color(0xFFEEF3FF);

  static const success700 = Color(0xFF05603A);
  static const success600 = Color(0xFF067647);
  static const success50 = Color(0xFFECFDF3);
  static const warning700 = Color(0xFF93370D);
  static const warning600 = Color(0xFFB54708);
  static const warning50 = Color(0xFFFFFAEB);
  static const danger700 = Color(0xFF912018);
  static const danger600 = Color(0xFFB42318);
  static const danger50 = Color(0xFFFEF3F2);

  static const canvas = Color(0xFFF5F6F8);

  /// Avatar tints, drawn from the brand, status and ink scales.
  static const avatarPalette = [brand700, success600, warning600, danger600, brand600, success700, warning700, ink600];
}

/// Semantic colors Material's [ColorScheme] has no slot for.
@immutable
class AppColors extends ThemeExtension<AppColors> {
  const AppColors({
    required this.success,
    required this.successSoft,
    required this.successText,
    required this.warningSoft,
    required this.warningText,
    required this.bubbleOther,
    required this.bubbleOtherBorder,
    required this.readTickOnMe,
  });

  final Color success;
  final Color successSoft;
  final Color successText;
  final Color warningSoft;
  final Color warningText;
  final Color bubbleOther;
  final Color bubbleOtherBorder;
  final Color readTickOnMe;

  static const light = AppColors(
    success: Ledger.success600,
    successSoft: Ledger.success50,
    successText: Ledger.success700,
    warningSoft: Ledger.warning50,
    warningText: Ledger.warning700,
    bubbleOther: Colors.white,
    bubbleOtherBorder: Ledger.ink200,
    readTickOnMe: Ledger.brand200,
  );

  static const dark = AppColors(
    success: Color(0xFF17B26A),
    successSoft: Color(0x2417B26A),
    successText: Color(0xFF75E0A7),
    warningSoft: Color(0x24F79009),
    warningText: Color(0xFFFEC84B),
    bubbleOther: Color(0xFF1F2531),
    bubbleOtherBorder: Color(0xFF262C38),
    readTickOnMe: Ledger.brand200,
  );

  static AppColors of(BuildContext context) => Theme.of(context).extension<AppColors>()!;

  @override
  AppColors copyWith({
    Color? success,
    Color? successSoft,
    Color? successText,
    Color? warningSoft,
    Color? warningText,
    Color? bubbleOther,
    Color? bubbleOtherBorder,
    Color? readTickOnMe,
  }) => AppColors(
    success: success ?? this.success,
    successSoft: successSoft ?? this.successSoft,
    successText: successText ?? this.successText,
    warningSoft: warningSoft ?? this.warningSoft,
    warningText: warningText ?? this.warningText,
    bubbleOther: bubbleOther ?? this.bubbleOther,
    bubbleOtherBorder: bubbleOtherBorder ?? this.bubbleOtherBorder,
    readTickOnMe: readTickOnMe ?? this.readTickOnMe,
  );

  @override
  AppColors lerp(AppColors? other, double t) {
    if (other == null) return this;
    return AppColors(
      success: Color.lerp(success, other.success, t)!,
      successSoft: Color.lerp(successSoft, other.successSoft, t)!,
      successText: Color.lerp(successText, other.successText, t)!,
      warningSoft: Color.lerp(warningSoft, other.warningSoft, t)!,
      warningText: Color.lerp(warningText, other.warningText, t)!,
      bubbleOther: Color.lerp(bubbleOther, other.bubbleOther, t)!,
      bubbleOtherBorder: Color.lerp(bubbleOtherBorder, other.bubbleOtherBorder, t)!,
      readTickOnMe: Color.lerp(readTickOnMe, other.readTickOnMe, t)!,
    );
  }
}

const _lightScheme = ColorScheme(
  brightness: Brightness.light,
  primary: Ledger.brand600,
  onPrimary: Colors.white,
  primaryContainer: Ledger.brand50,
  onPrimaryContainer: Ledger.brand700,
  secondary: Ledger.ink600,
  onSecondary: Colors.white,
  secondaryContainer: Ledger.ink100,
  onSecondaryContainer: Ledger.ink700,
  tertiary: Ledger.success600,
  onTertiary: Colors.white,
  error: Ledger.danger600,
  onError: Colors.white,
  errorContainer: Ledger.danger50,
  onErrorContainer: Ledger.danger700,
  surface: Colors.white,
  onSurface: Ledger.ink900,
  onSurfaceVariant: Ledger.ink500,
  surfaceContainerLowest: Colors.white,
  surfaceContainerLow: Ledger.ink50,
  surfaceContainer: Ledger.canvas,
  surfaceContainerHigh: Ledger.ink100,
  surfaceContainerHighest: Ledger.ink200,
  outline: Ledger.ink300,
  outlineVariant: Ledger.ink200,
  shadow: Ledger.ink900,
  scrim: Ledger.ink900,
  inverseSurface: Ledger.ink900,
  onInverseSurface: Colors.white,
  inversePrimary: Ledger.brand200,
  surfaceTint: Colors.transparent,
);

const _darkScheme = ColorScheme(
  brightness: Brightness.dark,
  primary: Ledger.brand500,
  onPrimary: Colors.white,
  primaryContainer: Color(0x293B6CF0),
  onPrimaryContainer: Ledger.brand200,
  secondary: Color(0xFFCECFD2),
  onSecondary: Ledger.ink900,
  secondaryContainer: Color(0xFF1F2531),
  onSecondaryContainer: Color(0xFFCECFD2),
  tertiary: Color(0xFF17B26A),
  onTertiary: Colors.white,
  error: Color(0xFFF04438),
  onError: Colors.white,
  errorContainer: Color(0x24F04438),
  onErrorContainer: Color(0xFFFDA29B),
  surface: Color(0xFF161B26),
  onSurface: Color(0xFFF5F5F6),
  onSurfaceVariant: Color(0xFF94969C),
  surfaceContainerLowest: Color(0xFF0C111D),
  surfaceContainerLow: Color(0xFF1B212C),
  surfaceContainer: Color(0xFF0C111D),
  surfaceContainerHigh: Color(0xFF1F2531),
  surfaceContainerHighest: Color(0xFF2A303C),
  outline: Color(0xFF333A47),
  outlineVariant: Color(0xFF262C38),
  shadow: Colors.black,
  scrim: Colors.black,
  inverseSurface: Color(0xFF333A47),
  onInverseSurface: Colors.white,
  inversePrimary: Ledger.brand600,
  surfaceTint: Colors.transparent,
);

const _font = 'IBM Plex Sans';
const _fontFallback = ['Noto Sans Arabic'];

/// Type scale: H1 24/32 · H2 20/28 · H3 16/24 semibold, body 14/20, label 13/18, caption 12/16.
TextTheme _textTheme(ColorScheme s) {
  // The family is set on every style: component themes take these styles directly,
  // bypassing ThemeData.fontFamily.
  TextStyle st(double size, double line, FontWeight w, [Color? c]) => TextStyle(
        fontFamily: _font,
        fontFamilyFallback: _fontFallback,
        fontSize: size,
        height: line / size,
        fontWeight: w,
        color: c ?? s.onSurface,
        letterSpacing: 0,
      );
  const r = FontWeight.w400, sb = FontWeight.w600;
  return TextTheme(
    displaySmall: st(28, 36, sb),
    headlineLarge: st(28, 36, sb),
    headlineMedium: st(24, 32, sb),
    headlineSmall: st(24, 32, sb),
    titleLarge: st(20, 28, sb),
    titleMedium: st(16, 24, sb),
    titleSmall: st(14, 20, sb),
    bodyLarge: st(15, 22, r),
    bodyMedium: st(14, 20, r),
    bodySmall: st(12, 16, r, s.onSurfaceVariant),
    labelLarge: st(14, 20, sb),
    labelMedium: st(13, 18, sb),
    labelSmall: st(12, 16, sb),
  );
}

ThemeData buildTheme(Brightness brightness) {
  final light = brightness == Brightness.light;
  final s = light ? _lightScheme : _darkScheme;
  final text = _textTheme(s);
  final r8 = RoundedRectangleBorder(borderRadius: BorderRadius.circular(8));
  final label = WidgetStatePropertyAll(text.labelLarge);
  OutlineInputBorder field(Color c, [double w = 1]) => OutlineInputBorder(
    borderRadius: BorderRadius.circular(8),
    borderSide: BorderSide(color: c, width: w),
  );

  return ThemeData(
    useMaterial3: true,
    brightness: brightness,
    colorScheme: s,
    fontFamily: _font,
    fontFamilyFallback: _fontFallback,
    textTheme: text,
    scaffoldBackgroundColor: light ? Ledger.canvas : const Color(0xFF0C111D),
    dividerColor: s.outlineVariant,
    hintColor: light ? Ledger.ink400 : const Color(0xFF6C727E),
    extensions: [light ? AppColors.light : AppColors.dark],
    appBarTheme: AppBarTheme(
      backgroundColor: s.surface,
      foregroundColor: s.onSurface,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      scrolledUnderElevation: 0,
      shape: Border(bottom: BorderSide(color: s.outlineVariant)),
      titleTextStyle: text.titleMedium,
      iconTheme: IconThemeData(color: s.onSurface),
      actionsIconTheme: IconThemeData(color: s.secondary),
    ),
    tabBarTheme: TabBarThemeData(
      labelColor: s.primary,
      unselectedLabelColor: s.onSurfaceVariant,
      labelStyle: text.labelLarge,
      unselectedLabelStyle: text.labelLarge,
      indicatorColor: s.primary,
      indicatorSize: TabBarIndicatorSize.label,
      dividerColor: s.outlineVariant,
    ),
    // Buttons: 40 px, radius 8, 14/600 (D00 "Buttons").
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: s.primary,
        foregroundColor: s.onPrimary,
        minimumSize: const Size(64, 40),
        padding: const EdgeInsets.symmetric(horizontal: 16),
        shape: r8,
        elevation: 0,
      ).copyWith(textStyle: label),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: s.primary,
        foregroundColor: s.onPrimary,
        minimumSize: const Size(64, 40),
        padding: const EdgeInsets.symmetric(horizontal: 16),
        shape: r8,
        elevation: 0,
      ).copyWith(textStyle: label),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        backgroundColor: s.surface,
        foregroundColor: light ? Ledger.ink700 : s.onSurface,
        minimumSize: const Size(64, 40),
        padding: const EdgeInsets.symmetric(horizontal: 16),
        shape: r8,
        side: BorderSide(color: s.outline),
      ).copyWith(textStyle: label),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        foregroundColor: s.primary,
        minimumSize: const Size(48, 40),
        padding: const EdgeInsets.symmetric(horizontal: 12),
        shape: r8,
      ).copyWith(textStyle: label),
    ),
    iconButtonTheme: IconButtonThemeData(style: IconButton.styleFrom(shape: r8)),
    floatingActionButtonTheme: FloatingActionButtonThemeData(
      backgroundColor: s.primary,
      foregroundColor: s.onPrimary,
      elevation: 2,
      focusElevation: 2,
      hoverElevation: 3,
      highlightElevation: 3,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
    ),
    // Inputs: 40 px, ink-300 border, brand-500 focus (D00 "Inputs").
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: s.surface,
      isDense: true,
      contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      hintStyle: text.bodyMedium?.copyWith(color: light ? Ledger.ink400 : const Color(0xFF6C727E)),
      labelStyle: text.bodyMedium?.copyWith(color: s.onSurfaceVariant),
      floatingLabelStyle: text.labelMedium?.copyWith(color: s.primary),
      helperStyle: text.bodySmall,
      errorStyle: text.bodySmall?.copyWith(color: s.error),
      prefixIconColor: light ? Ledger.ink400 : const Color(0xFF85888E),
      suffixIconColor: light ? Ledger.ink400 : const Color(0xFF85888E),
      border: field(s.outline),
      enabledBorder: field(s.outline),
      disabledBorder: field(s.outlineVariant),
      focusedBorder: field(Ledger.brand500, 1.5),
      errorBorder: field(s.error),
      focusedErrorBorder: field(s.error, 1.5),
    ),
    // Cards: flat, ink-200 border, radius 12.
    cardTheme: CardThemeData(
      color: s.surface,
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(color: s.outlineVariant),
      ),
    ),
    // Dialogs: radius 16, title 20/600, body ink-500 (G08).
    dialogTheme: DialogThemeData(
      backgroundColor: s.surface,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      titleTextStyle: text.titleLarge,
      contentTextStyle: text.bodyMedium?.copyWith(color: s.onSurfaceVariant),
    ),
    bottomSheetTheme: BottomSheetThemeData(
      backgroundColor: s.surface,
      surfaceTintColor: Colors.transparent,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(16))),
      showDragHandle: true,
      dragHandleColor: s.outline,
    ),
    popupMenuTheme: PopupMenuThemeData(
      color: s.surface,
      surfaceTintColor: Colors.transparent,
      elevation: 4,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(8),
        side: BorderSide(color: s.outlineVariant),
      ),
      textStyle: text.bodyMedium,
    ),
    // Toasts: ink-900, 13/600 white, radius 8 (G07).
    snackBarTheme: SnackBarThemeData(
      backgroundColor: light ? Ledger.ink900 : const Color(0xFF333A47),
      contentTextStyle: text.labelMedium?.copyWith(color: Colors.white),
      actionTextColor: Ledger.brand200,
      closeIconColor: Ledger.ink400,
      behavior: SnackBarBehavior.floating,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
    ),
    dividerTheme: DividerThemeData(color: s.outlineVariant, thickness: 1, space: 1),
    listTileTheme: ListTileThemeData(
      iconColor: s.secondary,
      titleTextStyle: text.bodyLarge,
      subtitleTextStyle: text.bodyMedium?.copyWith(fontSize: 13, color: s.onSurfaceVariant),
      shape: r8,
    ),
    badgeTheme: BadgeThemeData(
      backgroundColor: s.primary,
      textColor: s.onPrimary,
      textStyle: text.labelSmall,
      padding: const EdgeInsets.symmetric(horizontal: 6),
    ),
    chipTheme: ChipThemeData(
      backgroundColor: s.surface,
      selectedColor: s.primaryContainer,
      labelStyle: text.labelMedium?.copyWith(color: s.secondary),
      secondaryLabelStyle: text.labelMedium?.copyWith(color: s.onPrimaryContainer),
      side: BorderSide(color: s.outline),
      shape: r8,
      showCheckmark: false,
    ),
    checkboxTheme: CheckboxThemeData(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(5)),
      side: BorderSide(color: s.outline),
    ),
    switchTheme: SwitchThemeData(
      trackOutlineColor: const WidgetStatePropertyAll(Colors.transparent),
      thumbColor: const WidgetStatePropertyAll(Colors.white),
      trackColor: WidgetStateProperty.resolveWith((st) => st.contains(WidgetState.selected) ? s.primary : s.surfaceContainerHighest),
    ),
    progressIndicatorTheme: ProgressIndicatorThemeData(color: s.primary, linearTrackColor: s.surfaceContainerHighest),
  );
}
