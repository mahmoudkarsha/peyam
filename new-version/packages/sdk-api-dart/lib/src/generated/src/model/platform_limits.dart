//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/platform_limit.dart';
import 'package:json_annotation/json_annotation.dart';

part 'platform_limits.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class PlatformLimits {
  /// Returns a new [PlatformLimits] instance.
  PlatformLimits({required this.addressRequestsPerMinute});

  @JsonKey(
    name: r'addressRequestsPerMinute',
    required: true,
    includeIfNull: false,
  )
  final PlatformLimit addressRequestsPerMinute;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is PlatformLimits &&
          other.addressRequestsPerMinute == addressRequestsPerMinute;

  @override
  int get hashCode => addressRequestsPerMinute.hashCode;

  factory PlatformLimits.fromJson(Map<String, dynamic> json) =>
      _$PlatformLimitsFromJson(json);

  Map<String, dynamic> toJson() => _$PlatformLimitsToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
