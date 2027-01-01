//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/phone_platform.dart';
import 'package:json_annotation/json_annotation.dart';

part 'push_device.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class PushDevice {
  /// Returns a new [PushDevice] instance.
  PushDevice({
    required this.id,

    required this.platform,

    required this.createdAt,
  });

  @JsonKey(name: r'id', required: true, includeIfNull: false)
  final String id;

  @JsonKey(
    name: r'platform',
    required: true,
    includeIfNull: false,
    unknownEnumValue: PhonePlatform.unknownDefaultOpenApi,
  )
  final PhonePlatform platform;

  @JsonKey(name: r'createdAt', required: true, includeIfNull: false)
  final DateTime createdAt;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is PushDevice &&
          other.id == id &&
          other.platform == platform &&
          other.createdAt == createdAt;

  @override
  int get hashCode => id.hashCode + platform.hashCode + createdAt.hashCode;

  factory PushDevice.fromJson(Map<String, dynamic> json) =>
      _$PushDeviceFromJson(json);

  Map<String, dynamic> toJson() => _$PushDeviceToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
