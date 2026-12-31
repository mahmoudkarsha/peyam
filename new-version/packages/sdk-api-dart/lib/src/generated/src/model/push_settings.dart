//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'push_settings.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class PushSettings {
  /// Returns a new [PushSettings] instance.
  PushSettings({
    required this.webPushEnabled,

    this.webPushPublicKey,

    required this.phonePushEnabled,
  });

  @JsonKey(name: r'webPushEnabled', required: true, includeIfNull: false)
  final bool webPushEnabled;

  /// The VAPID key for `PushManager.subscribe`. Missing when web push is off.
  @JsonKey(name: r'webPushPublicKey', required: false, includeIfNull: false)
  final String? webPushPublicKey;

  @JsonKey(name: r'phonePushEnabled', required: true, includeIfNull: false)
  final bool phonePushEnabled;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is PushSettings &&
          other.webPushEnabled == webPushEnabled &&
          other.webPushPublicKey == webPushPublicKey &&
          other.phonePushEnabled == phonePushEnabled;

  @override
  int get hashCode =>
      webPushEnabled.hashCode +
      webPushPublicKey.hashCode +
      phonePushEnabled.hashCode;

  factory PushSettings.fromJson(Map<String, dynamic> json) =>
      _$PushSettingsFromJson(json);

  Map<String, dynamic> toJson() => _$PushSettingsToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
