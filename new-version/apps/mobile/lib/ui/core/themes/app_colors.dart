import 'package:material_ui/material_ui.dart';

/// The colours of the app: the web app's theme, with the platform's own main
/// colour. **The one file to change the look's colours.**
///
/// The values are those of the web app's CSS variables, converted from OKLCH.
ColorScheme appColorScheme(Brightness brightness) => switch (brightness) {
  Brightness.light => _scheme(
    brightness,
    primary: const Color(0xFF654EE7),
    onPrimary: const Color(0xFFFCFCFC),
    background: const Color(0xFFFBFCFD),
    foreground: const Color(0xFF15151F),
    card: const Color(0xFFFFFFFF),
    secondary: const Color(0xFFF1F1FA),
    onSecondary: const Color(0xFF2C2B41),
    muted: const Color(0xFFF3F3F7),
    mutedForeground: const Color(0xFF686774),
    accent: const Color(0xFFECECFF),
    onAccent: const Color(0xFF352D76),
    destructive: const Color(0xFFC21725),
    onDestructive: const Color(0xFFFFFFFF),
    border: const Color(0xFFE2E2E8),
    input: const Color(0xFF858592),
  ),
  Brightness.dark => _scheme(
    brightness,
    primary: const Color(0xFF928DFF),
    onPrimary: const Color(0xFF0C0C16),
    background: const Color(0xFF0F0F14),
    foreground: const Color(0xFFF1F1F5),
    card: const Color(0xFF18171F),
    secondary: const Color(0xFF23232D),
    onSecondary: const Color(0xFFEAEAF2),
    muted: const Color(0xFF212129),
    mutedForeground: const Color(0xFFA3A3B1),
    accent: const Color(0xFF28293F),
    onAccent: const Color(0xFFE0E2FF),
    destructive: const Color(0xFFFD7273),
    onDestructive: const Color(0xFF2A0608),
    border: const Color(0xFF2D2D35),
    input: const Color(0xFF62626E),
  ),
};

ColorScheme _scheme(
  Brightness brightness, {
  required Color primary,
  required Color onPrimary,
  required Color background,
  required Color foreground,
  required Color card,
  required Color secondary,
  required Color onSecondary,
  required Color muted,
  required Color mutedForeground,
  required Color accent,
  required Color onAccent,
  required Color destructive,
  required Color onDestructive,
  required Color border,
  required Color input,
}) => ColorScheme.fromSeed(seedColor: primary, brightness: brightness).copyWith(
  primary: primary,
  onPrimary: onPrimary,
  primaryContainer: accent,
  onPrimaryContainer: onAccent,
  secondary: secondary,
  onSecondary: onSecondary,
  secondaryContainer: accent,
  onSecondaryContainer: onAccent,
  surface: background,
  onSurface: foreground,
  onSurfaceVariant: mutedForeground,
  surfaceContainerLowest: card,
  surfaceContainerLow: card,
  surfaceContainer: card,
  surfaceContainerHigh: card,
  surfaceContainerHighest: muted,
  outline: input,
  outlineVariant: border,
  error: destructive,
  onError: onDestructive,
  errorContainer: Color.alphaBlend(destructive.withValues(alpha: 0.1), card),
  onErrorContainer: destructive,
);

/// The colours that Material lacks. Each has a partner for the text on it.
@immutable
class StatusColors extends ThemeExtension<StatusColors> {
  const StatusColors._({
    required this.success,
    required this.onSuccess,
    required this.warning,
    required this.onWarning,
  });

  /// The values for light or dark.
  factory StatusColors.of(Brightness brightness) => switch (brightness) {
    Brightness.light => const StatusColors._(
      success: Color(0xFF006E3B),
      onSuccess: Color(0xFFFFFFFF),
      warning: Color(0xFF9A4400),
      onWarning: Color(0xFFFFFFFF),
    ),
    Brightness.dark => const StatusColors._(
      success: Color(0xFF43C07A),
      onSuccess: Color(0xFF00391A),
      warning: Color(0xFFF5AE39),
      onWarning: Color(0xFF3A2400),
    ),
  };

  /// Something went well: delivered, online.
  final Color success;

  /// Text and icons on [success].
  final Color onSuccess;

  /// Something needs attention, but nothing is broken.
  final Color warning;

  /// Text and icons on [warning].
  final Color onWarning;

  @override
  StatusColors copyWith({
    Color? success,
    Color? onSuccess,
    Color? warning,
    Color? onWarning,
  }) => StatusColors._(
    success: success ?? this.success,
    onSuccess: onSuccess ?? this.onSuccess,
    warning: warning ?? this.warning,
    onWarning: onWarning ?? this.onWarning,
  );

  @override
  StatusColors lerp(StatusColors? other, double t) => StatusColors._(
    success: Color.lerp(success, other?.success, t)!,
    onSuccess: Color.lerp(onSuccess, other?.onSuccess, t)!,
    warning: Color.lerp(warning, other?.warning, t)!,
    onWarning: Color.lerp(onWarning, other?.onWarning, t)!,
  );
}
