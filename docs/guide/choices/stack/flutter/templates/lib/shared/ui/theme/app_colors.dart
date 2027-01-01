import 'package:material_ui/material_ui.dart';

/// The brand's colour. Material works out all other colours from it, for light
/// and dark, so that text can always be read on them.
const _brand = Color(0xFF0B57D0);

/// The colours that Material knows, such as `primary`, `error` and `surface`.
///
/// To decide one yourself, add it here for light and dark, with its partner:
/// `primary:` and `onPrimary:`.
ColorScheme appColorScheme(Brightness brightness) => ColorScheme.fromSeed(
  seedColor: _brand,
  brightness: brightness,
  // Stays close to the brand's colour. Material's default makes it greyer.
  dynamicSchemeVariant: DynamicSchemeVariant.fidelity,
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
      success: Color(0xFF1B6E3C),
      onSuccess: Color(0xFFFFFFFF),
      warning: Color(0xFF8A5000),
      onWarning: Color(0xFFFFFFFF),
    ),
    Brightness.dark => const StatusColors._(
      success: Color(0xFF86D89F),
      onSuccess: Color(0xFF00391A),
      warning: Color(0xFFFFB95C),
      onWarning: Color(0xFF4A2800),
    ),
  };

  /// Something went well: paid, delivered.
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
