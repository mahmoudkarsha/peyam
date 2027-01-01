//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/phone_platform.dart';
import 'package:json_annotation/json_annotation.dart';

part 'new_push_device.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class NewPushDevice {
  /// Returns a new [NewPushDevice] instance.
  NewPushDevice({required this.token, required this.platform});

  /// The token of Firebase.
  @JsonKey(name: r'token', required: true, includeIfNull: false)
  final String token;

  @JsonKey(
    name: r'platform',
    required: true,
    includeIfNull: false,
    unknownEnumValue: PhonePlatform.unknownDefaultOpenApi,
  )
  final PhonePlatform platform;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is NewPushDevice &&
          other.token == token &&
          other.platform == platform;

  @override
  int get hashCode => token.hashCode + platform.hashCode;

  factory NewPushDevice.fromJson(Map<String, dynamic> json) =>
      _$NewPushDeviceFromJson(json);

  Map<String, dynamic> toJson() => _$NewPushDeviceToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
