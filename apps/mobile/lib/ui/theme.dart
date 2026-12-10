import 'dart:math' as math;

import 'package:flutter/material.dart';

/// The web app's shadcn/ui design tokens (`apps/web/src/styles/app.css`), converted from
/// oklch to sRGB. Keep the two in step: a token changed there changes here.
@immutable
class AppColors extends ThemeExtension<AppColors> {
  const AppColors({
    required this.background,
    required this.foreground,
    required this.card,
    required this.popover,
    required this.primary,
    required this.primaryForeground,
    required this.secondary,
    required this.secondaryForeground,
    required this.muted,
    required this.mutedForeground,
    required this.accent,
    required this.accentForeground,
    required this.destructive,
    required this.success,
    required this.warning,
    required this.online,
    required this.border,
    required this.input,
    required this.ring,
    required this.chat,
    required this.bubbleOut,
    required this.bubbleOutForeground,
    required this.bubbleIn,
    required this.bubbleInForeground,
    required this.dark,
  });

  final Color background;
  final Color foreground;
  final Color card;
  final Color popover;
  final Color primary;
  final Color primaryForeground;
  final Color secondary;
  final Color secondaryForeground;
  final Color muted;
  final Color mutedForeground;
  final Color accent;
  final Color accentForeground;
  final Color destructive;
  final Color success;
  final Color warning;
  final Color online;
  final Color border;
  final Color input;
  final Color ring;
  final Color chat;
  final Color bubbleOut;
  final Color bubbleOutForeground;
  final Color bubbleIn;
  final Color bubbleInForeground;
  final bool dark;

  Color get successSoft => success.withValues(alpha: dark ? 0.16 : 0.1);
  Color get warningSoft => warning.withValues(alpha: dark ? 0.16 : 0.12);
  Color get warningText => dark ? warning : const Color(0xFF9A5A00);
  Color get destructiveSoft => destructive.withValues(alpha: dark ? 0.18 : 0.1);

  static const light = AppColors(
    background: Color(0xFFFBFCFD),
    foreground: Color(0xFF15151F),
    card: Color(0xFFFFFFFF),
    popover: Color(0xFFFFFFFF),
    primary: Color(0xFF654EE7),
    primaryForeground: Color(0xFFFCFCFC),
    secondary: Color(0xFFF1F1FA),
    secondaryForeground: Color(0xFF2C2B41),
    muted: Color(0xFFF3F3F7),
    mutedForeground: Color(0xFF686774),
    accent: Color(0xFFECECFF),
    accentForeground: Color(0xFF352D76),
    destructive: Color(0xFFDF202E),
    success: Color(0xFF009956),
    warning: Color(0xFFE78C08),
    online: Color(0xFF37BB62),
    border: Color(0xFFE2E2E8),
    input: Color(0xFFDDDDE4),
    ring: Color(0xFF756BE6),
    chat: Color(0xFFF6F6FB),
    bubbleOut: Color(0xFF654EE7),
    bubbleOutForeground: Color(0xFFFCFCFC),
    bubbleIn: Color(0xFFFFFFFF),
    bubbleInForeground: Color(0xFF15151F),
    dark: false,
  );

  static const darkTheme = AppColors(
    background: Color(0xFF0F0F14),
    foreground: Color(0xFFF1F1F5),
    card: Color(0xFF18171F),
    popover: Color(0xFF1A1A21),
    primary: Color(0xFF867CFF),
    primaryForeground: Color(0xFF0C0C16),
    secondary: Color(0xFF23232D),
    secondaryForeground: Color(0xFFEAEAF2),
    muted: Color(0xFF212129),
    mutedForeground: Color(0xFF9D9DAB),
    accent: Color(0xFF28293F),
    accentForeground: Color(0xFFE0E2FF),
    destructive: Color(0xFFF75C61),
    success: Color(0xFF43C07A),
    warning: Color(0xFFF5AE39),
    online: Color(0xFF4BCB71),
    border: Color(0x17FFFFFF),
    input: Color(0x24FFFFFF),
    ring: Color(0xFF8680F5),
    chat: Color(0xFF0B0B0F),
    bubbleOut: Color(0xFF5A4EBF),
    bubbleOutForeground: Color(0xFFFCFCFC),
    bubbleIn: Color(0xFF1E1E27),
    bubbleInForeground: Color(0xFFF1F1F5),
    dark: true,
  );

  static AppColors of(BuildContext context) => Theme.of(context).extension<AppColors>()!;

  @override
  AppColors copyWith() => this;

  @override
  AppColors lerp(AppColors? other, double t) {
    if (other == null) return this;
    Color l(Color a, Color b) => Color.lerp(a, b, t)!;
    return AppColors(
      background: l(background, other.background),
      foreground: l(foreground, other.foreground),
      card: l(card, other.card),
      popover: l(popover, other.popover),
      primary: l(primary, other.primary),
      primaryForeground: l(primaryForeground, other.primaryForeground),
      secondary: l(secondary, other.secondary),
      secondaryForeground: l(secondaryForeground, other.secondaryForeground),
      muted: l(muted, other.muted),
      mutedForeground: l(mutedForeground, other.mutedForeground),
      accent: l(accent, other.accent),
      accentForeground: l(accentForeground, other.accentForeground),
      destructive: l(destructive, other.destructive),
      success: l(success, other.success),
      warning: l(warning, other.warning),
      online: l(online, other.online),
      border: l(border, other.border),
      input: l(input, other.input),
      ring: l(ring, other.ring),
      chat: l(chat, other.chat),
      bubbleOut: l(bubbleOut, other.bubbleOut),
      bubbleOutForeground: l(bubbleOutForeground, other.bubbleOutForeground),
      bubbleIn: l(bubbleIn, other.bubbleIn),
      bubbleInForeground: l(bubbleInForeground, other.bubbleInForeground),
      dark: t < 0.5 ? dark : other.dark,
    );
  }
}

/// Fixed colours for the always-dark call screen.
abstract final class CallColors {
  static const background = Color(0xFF0F0F14);
  static const surface = Color(0xFF23232D);
  static const raised = Color(0xFF2E2E3A);
  static const text = Color(0xFFF1F1F5);
  static const muted = Color(0xFF9D9DAB);
  static const subtle = Color(0xFF686774);
  static const danger = Color(0xFFDF202E);
  static const success = Color(0xFF009956);
  static const primary = Color(0xFF867CFF);
  static const primaryDeep = Color(0xFF5A4EBF);
  static const soft = Color(0xFFC9C9D3);
}

/// Radii of the web's `--radius: 0.75rem` scale.
abstract final class Radii {
  static const sm = 7.2;
  static const md = 9.6;
  static const lg = 12.0;
  static const xl = 16.8;
  static const xxl = 21.6;
}

/// oklch → sRGB, for colours the web computes from a hue (avatars, sender names).
Color oklch(double l, double c, double hueDeg) {
  final h = hueDeg * math.pi / 180;
  final a = c * math.cos(h), b = c * math.sin(h);
  final l1 = math.pow(l + 0.3963377774 * a + 0.2158037573 * b, 3).toDouble();
  final m1 = math.pow(l - 0.1055613458 * a - 0.0638541728 * b, 3).toDouble();
  final s1 = math.pow(l - 0.0894841775 * a - 1.291485548 * b, 3).toDouble();
  int g(double x) {
    x = x.clamp(0.0, 1.0);
    return (255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * math.pow(x, 1 / 2.4) - 0.055)).round();
  }

  return Color.fromARGB(
    255,
    g(4.0767416621 * l1 - 3.3077115913 * m1 + 0.2309699292 * s1),
    g(-1.2684380046 * l1 + 2.6097574011 * m1 - 0.3413193965 * s1),
    g(-0.0041960863 * l1 - 0.7034186147 * m1 + 1.707614701 * s1),
  );
}

/// Same hue as the web's `hueFor(seed)`: 12 steps of 30°.
int hueFor(String seed) {
  var h = 0;
  for (final c in seed.codeUnits) {
    h = (h * 31 + c) & 0xffffffff;
  }
  return (h % 12) * 30 + 10;
}

const _font = 'Geist';
const _fontFallback = ['Noto Sans Arabic'];

TextTheme _textTheme(AppColors c) {
  // The family is set on every style: component themes take these styles directly.
  TextStyle st(double size, double line, FontWeight w, [Color? color, double spacing = 0]) => TextStyle(
        fontFamily: _font,
        fontFamilyFallback: _fontFallback,
        fontSize: size,
        height: line / size,
        fontWeight: w,
        color: color ?? c.foreground,
        letterSpacing: spacing,
      );
  const r = FontWeight.w400, md = FontWeight.w500, sb = FontWeight.w600;
  return TextTheme(
    displaySmall: st(30, 36, sb, null, -0.6),
    headlineLarge: st(28, 34, sb, null, -0.5),
    headlineMedium: st(24, 30, sb, null, -0.4),
    headlineSmall: st(22, 28, sb, null, -0.3),
    titleLarge: st(18, 26, sb, null, -0.2),
    titleMedium: st(16, 24, sb),
    titleSmall: st(14, 20, sb),
    bodyLarge: st(15, 22, r),
    bodyMedium: st(14, 20, r),
    bodySmall: st(12.5, 16, r, c.mutedForeground),
    labelLarge: st(14, 20, md),
    labelMedium: st(13, 18, md),
    labelSmall: st(11.5, 16, md),
  );
}

ThemeData buildTheme(Brightness brightness) {
  final light = brightness == Brightness.light;
  final c = light ? AppColors.light : AppColors.darkTheme;
  final s = ColorScheme(
    brightness: brightness,
    primary: c.primary,
    onPrimary: c.primaryForeground,
    primaryContainer: c.accent,
    onPrimaryContainer: c.accentForeground,
    secondary: c.secondaryForeground,
    onSecondary: c.secondary,
    secondaryContainer: c.secondary,
    onSecondaryContainer: c.secondaryForeground,
    tertiary: c.success,
    onTertiary: Colors.white,
    error: c.destructive,
    onError: Colors.white,
    errorContainer: c.destructiveSoft,
    onErrorContainer: c.destructive,
    surface: c.card,
    onSurface: c.foreground,
    onSurfaceVariant: c.mutedForeground,
    surfaceContainerLowest: c.card,
    surfaceContainerLow: c.muted,
    surfaceContainer: c.background,
    surfaceContainerHigh: c.secondary,
    surfaceContainerHighest: c.muted,
    outline: c.input,
    outlineVariant: c.border,
    shadow: Colors.black,
    scrim: Colors.black,
    inverseSurface: c.foreground,
    onInverseSurface: c.background,
    inversePrimary: c.accent,
    surfaceTint: Colors.transparent,
  );
  final text = _textTheme(c);
  final rMd = RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.md));
  final rLg = RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.lg));
  final label = WidgetStatePropertyAll(text.labelLarge);
  OutlineInputBorder field(Color color, [double w = 1]) => OutlineInputBorder(
        borderRadius: BorderRadius.circular(Radii.md),
        borderSide: BorderSide(color: color, width: w),
      );

  return ThemeData(
    useMaterial3: true,
    brightness: brightness,
    colorScheme: s,
    fontFamily: _font,
    fontFamilyFallback: _fontFallback,
    textTheme: text,
    scaffoldBackgroundColor: c.background,
    canvasColor: c.background,
    dividerColor: c.border,
    hintColor: c.mutedForeground,
    splashFactory: InkSparkle.splashFactory,
    extensions: [c],
    appBarTheme: AppBarTheme(
      backgroundColor: c.background,
      foregroundColor: c.foreground,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      scrolledUnderElevation: 0,
      shape: Border(bottom: BorderSide(color: c.border)),
      titleTextStyle: text.titleMedium,
      iconTheme: IconThemeData(color: c.foreground, size: 22),
      actionsIconTheme: IconThemeData(color: c.mutedForeground, size: 22),
    ),
    // shadcn Tabs: a muted track with the active tab raised on it.
    tabBarTheme: TabBarThemeData(
      labelColor: c.foreground,
      unselectedLabelColor: c.mutedForeground,
      labelStyle: text.labelLarge,
      unselectedLabelStyle: text.labelLarge,
      indicatorSize: TabBarIndicatorSize.tab,
      dividerHeight: 0,
      overlayColor: const WidgetStatePropertyAll(Colors.transparent),
      splashFactory: NoSplash.splashFactory,
      indicator: BoxDecoration(
        color: light ? c.card : c.input,
        borderRadius: BorderRadius.circular(Radii.md),
        boxShadow: light ? const [BoxShadow(color: Color(0x14000000), blurRadius: 3, offset: Offset(0, 1))] : null,
      ),
    ),
    // shadcn Button: h-10, radius md, 14/500.
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: c.primary,
        foregroundColor: c.primaryForeground,
        disabledBackgroundColor: c.primary.withValues(alpha: 0.5),
        disabledForegroundColor: c.primaryForeground.withValues(alpha: 0.8),
        minimumSize: const Size(64, 42),
        padding: const EdgeInsets.symmetric(horizontal: 16),
        shape: rMd,
        elevation: 0,
      ).copyWith(textStyle: label),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: c.secondary,
        foregroundColor: c.secondaryForeground,
        minimumSize: const Size(64, 42),
        padding: const EdgeInsets.symmetric(horizontal: 16),
        shape: rMd,
        elevation: 0,
      ).copyWith(textStyle: label),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        backgroundColor: light ? c.card : c.input.withValues(alpha: 0.06),
        foregroundColor: c.foreground,
        minimumSize: const Size(64, 42),
        padding: const EdgeInsets.symmetric(horizontal: 16),
        shape: rMd,
        side: BorderSide(color: c.input),
      ).copyWith(textStyle: label),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        foregroundColor: c.primary,
        minimumSize: const Size(48, 40),
        padding: const EdgeInsets.symmetric(horizontal: 12),
        shape: rMd,
      ).copyWith(textStyle: label),
    ),
    iconButtonTheme: IconButtonThemeData(
      style: IconButton.styleFrom(
        shape: const CircleBorder(),
        foregroundColor: c.mutedForeground,
        disabledForegroundColor: c.mutedForeground.withValues(alpha: 0.4),
      ),
    ),
    floatingActionButtonTheme: FloatingActionButtonThemeData(
      backgroundColor: c.primary,
      foregroundColor: c.primaryForeground,
      elevation: 3,
      focusElevation: 3,
      hoverElevation: 4,
      highlightElevation: 4,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.xl)),
    ),
    // shadcn Input: h-10, input border, ring on focus.
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: light ? c.card : c.input.withValues(alpha: 0.1),
      isDense: true,
      contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
      hintStyle: text.bodyMedium?.copyWith(color: c.mutedForeground),
      labelStyle: text.bodyMedium?.copyWith(color: c.mutedForeground),
      floatingLabelStyle: text.labelMedium?.copyWith(color: c.primary),
      helperStyle: text.bodySmall,
      errorStyle: text.bodySmall?.copyWith(color: c.destructive),
      prefixIconColor: c.mutedForeground,
      suffixIconColor: c.mutedForeground,
      border: field(c.input),
      enabledBorder: field(c.input),
      disabledBorder: field(c.border),
      focusedBorder: field(c.ring, 1.5),
      errorBorder: field(c.destructive),
      focusedErrorBorder: field(c.destructive, 1.5),
    ),
    // shadcn Card: border, radius xl, a faint shadow in light mode.
    cardTheme: CardThemeData(
      color: c.card,
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(Radii.xl),
        side: BorderSide(color: c.border),
      ),
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: c.popover,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(Radii.xl),
        side: BorderSide(color: c.border),
      ),
      titleTextStyle: text.titleLarge,
      contentTextStyle: text.bodyMedium?.copyWith(color: c.mutedForeground),
    ),
    bottomSheetTheme: BottomSheetThemeData(
      backgroundColor: c.popover,
      surfaceTintColor: Colors.transparent,
      modalBarrierColor: Colors.black.withValues(alpha: light ? 0.3 : 0.55),
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(Radii.xxl))),
      showDragHandle: true,
      dragHandleColor: c.input,
      dragHandleSize: const Size(36, 4),
    ),
    popupMenuTheme: PopupMenuThemeData(
      color: c.popover,
      surfaceTintColor: Colors.transparent,
      elevation: 6,
      shadowColor: Colors.black.withValues(alpha: 0.2),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(Radii.lg),
        side: BorderSide(color: c.border),
      ),
      textStyle: text.bodyMedium,
      labelTextStyle: WidgetStatePropertyAll(text.bodyMedium),
    ),
    menuTheme: MenuThemeData(
      style: MenuStyle(
        backgroundColor: WidgetStatePropertyAll(c.popover),
        surfaceTintColor: const WidgetStatePropertyAll(Colors.transparent),
        shape: WidgetStatePropertyAll(RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(Radii.lg),
          side: BorderSide(color: c.border),
        )),
      ),
    ),
    // sonner-style toast: popover card, foreground text.
    snackBarTheme: SnackBarThemeData(
      backgroundColor: light ? c.foreground : c.popover,
      contentTextStyle: text.labelMedium?.copyWith(color: light ? c.background : c.foreground),
      actionTextColor: c.primary,
      closeIconColor: c.mutedForeground,
      behavior: SnackBarBehavior.floating,
      elevation: 4,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(Radii.lg),
        side: light ? BorderSide.none : BorderSide(color: c.border),
      ),
    ),
    dividerTheme: DividerThemeData(color: c.border, thickness: 1, space: 1),
    listTileTheme: ListTileThemeData(
      iconColor: c.mutedForeground,
      titleTextStyle: text.bodyLarge?.copyWith(fontWeight: FontWeight.w500),
      subtitleTextStyle: text.bodyMedium?.copyWith(fontSize: 13, color: c.mutedForeground),
      shape: rLg,
      minLeadingWidth: 24,
    ),
    badgeTheme: BadgeThemeData(
      backgroundColor: c.primary,
      textColor: c.primaryForeground,
      textStyle: text.labelSmall?.copyWith(fontWeight: FontWeight.w600),
      padding: const EdgeInsets.symmetric(horizontal: 6),
    ),
    chipTheme: ChipThemeData(
      backgroundColor: c.card,
      selectedColor: c.accent,
      labelStyle: text.labelMedium?.copyWith(color: c.foreground),
      secondaryLabelStyle: text.labelMedium?.copyWith(color: c.accentForeground),
      side: BorderSide(color: c.border),
      shape: const StadiumBorder(),
      showCheckmark: false,
    ),
    segmentedButtonTheme: SegmentedButtonThemeData(
      style: SegmentedButton.styleFrom(
        backgroundColor: c.muted,
        foregroundColor: c.mutedForeground,
        selectedBackgroundColor: light ? c.card : c.input,
        selectedForegroundColor: c.foreground,
        side: BorderSide(color: c.border),
        shape: rMd,
        textStyle: text.labelMedium,
      ),
    ),
    checkboxTheme: CheckboxThemeData(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(4)),
      side: BorderSide(color: c.input, width: 1.5),
      fillColor: WidgetStateProperty.resolveWith((st) => st.contains(WidgetState.selected) ? c.primary : Colors.transparent),
      checkColor: WidgetStatePropertyAll(c.primaryForeground),
    ),
    radioTheme: RadioThemeData(
      fillColor: WidgetStateProperty.resolveWith((st) => st.contains(WidgetState.selected) ? c.primary : c.input),
    ),
    switchTheme: SwitchThemeData(
      trackOutlineColor: const WidgetStatePropertyAll(Colors.transparent),
      thumbColor: WidgetStatePropertyAll(light ? Colors.white : c.foreground),
      trackColor: WidgetStateProperty.resolveWith((st) => st.contains(WidgetState.selected) ? c.primary : c.input),
    ),
    progressIndicatorTheme: ProgressIndicatorThemeData(
      color: c.primary,
      linearTrackColor: c.primary.withValues(alpha: 0.15),
      circularTrackColor: Colors.transparent,
      linearMinHeight: 4,
      borderRadius: BorderRadius.circular(4),
    ),
    tooltipTheme: TooltipThemeData(
      decoration: BoxDecoration(color: c.foreground, borderRadius: BorderRadius.circular(Radii.md)),
      textStyle: text.labelSmall?.copyWith(color: c.background),
    ),
  );
}

/// A filled round icon button (send, primary actions). The theme's icon buttons are muted ghosts.
ButtonStyle filledIconStyle(BuildContext context, {double size = 40}) {
  final c = AppColors.of(context);
  return IconButton.styleFrom(
    backgroundColor: c.primary,
    foregroundColor: c.primaryForeground,
    disabledBackgroundColor: c.primary.withValues(alpha: 0.4),
    disabledForegroundColor: c.primaryForeground.withValues(alpha: 0.8),
    fixedSize: Size(size, size),
    minimumSize: Size(size, size),
  );
}
