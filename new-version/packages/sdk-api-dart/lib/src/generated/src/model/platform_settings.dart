//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'platform_settings.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class PlatformSettings {
  /// Returns a new [PlatformSettings] instance.
  PlatformSettings({
    required this.loginEnabled,

    required this.registrationEnabled,

    this.updatedAt,
  });

  /// Off: only super admins get in.
  @JsonKey(name: r'loginEnabled', required: true, includeIfNull: false)
  final bool loginEnabled;

  /// Off: nobody can sign up without an invitation. It is off in a new installation.
  @JsonKey(name: r'registrationEnabled', required: true, includeIfNull: false)
  final bool registrationEnabled;

  /// Missing while never changed.
  @JsonKey(name: r'updatedAt', required: false, includeIfNull: false)
  final DateTime? updatedAt;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is PlatformSettings &&
          other.loginEnabled == loginEnabled &&
          other.registrationEnabled == registrationEnabled &&
          other.updatedAt == updatedAt;

  @override
  int get hashCode =>
      loginEnabled.hashCode + registrationEnabled.hashCode + updatedAt.hashCode;

  factory PlatformSettings.fromJson(Map<String, dynamic> json) =>
      _$PlatformSettingsFromJson(json);

  Map<String, dynamic> toJson() => _$PlatformSettingsToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
