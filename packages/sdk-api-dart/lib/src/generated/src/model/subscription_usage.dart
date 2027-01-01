//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/storage_level.dart';
import 'package:json_annotation/json_annotation.dart';

part 'subscription_usage.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class SubscriptionUsage {
  /// Returns a new [SubscriptionUsage] instance.
  SubscriptionUsage({
    required this.members,

    required this.storageBytes,

    required this.storageLevel,
  });

  @JsonKey(name: r'members', required: true, includeIfNull: false)
  final int members;

  @JsonKey(name: r'storageBytes', required: true, includeIfNull: false)
  final int storageBytes;

  @JsonKey(
    name: r'storageLevel',
    required: true,
    includeIfNull: false,
    unknownEnumValue: StorageLevel.unknownDefaultOpenApi,
  )
  final StorageLevel storageLevel;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is SubscriptionUsage &&
          other.members == members &&
          other.storageBytes == storageBytes &&
          other.storageLevel == storageLevel;

  @override
  int get hashCode =>
      members.hashCode + storageBytes.hashCode + storageLevel.hashCode;

  factory SubscriptionUsage.fromJson(Map<String, dynamic> json) =>
      _$SubscriptionUsageFromJson(json);

  Map<String, dynamic> toJson() => _$SubscriptionUsageToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
