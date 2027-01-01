//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'platform_limit_changes.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class PlatformLimitChanges {
  /// Returns a new [PlatformLimitChanges] instance.
  PlatformLimitChanges({this.addressRequestsPerMinute});

  /// How many requests one address may send in a minute. Everybody in an office can share one address.
  @JsonKey(
    name: r'addressRequestsPerMinute',
    required: false,
    includeIfNull: false,
  )
  final int? addressRequestsPerMinute;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is PlatformLimitChanges &&
          other.addressRequestsPerMinute == addressRequestsPerMinute;

  @override
  int get hashCode => (addressRequestsPerMinute == null
      ? 0
      : addressRequestsPerMinute.hashCode);

  factory PlatformLimitChanges.fromJson(Map<String, dynamic> json) =>
      _$PlatformLimitChangesFromJson(json);

  Map<String, dynamic> toJson() => _$PlatformLimitChangesToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
