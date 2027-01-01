//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'platform_settings_changes.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class PlatformSettingsChanges {
  /// Returns a new [PlatformSettingsChanges] instance.
  PlatformSettingsChanges({this.loginEnabled, this.registrationEnabled});

  @JsonKey(name: r'loginEnabled', required: false, includeIfNull: false)
  final bool? loginEnabled;

  @JsonKey(name: r'registrationEnabled', required: false, includeIfNull: false)
  final bool? registrationEnabled;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is PlatformSettingsChanges &&
          other.loginEnabled == loginEnabled &&
          other.registrationEnabled == registrationEnabled;

  @override
  int get hashCode => loginEnabled.hashCode + registrationEnabled.hashCode;

  factory PlatformSettingsChanges.fromJson(Map<String, dynamic> json) =>
      _$PlatformSettingsChangesFromJson(json);

  Map<String, dynamic> toJson() => _$PlatformSettingsChangesToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
