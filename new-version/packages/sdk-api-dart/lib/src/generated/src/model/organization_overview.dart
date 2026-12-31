//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/organization_storage.dart';
import 'package:json_annotation/json_annotation.dart';

part 'organization_overview.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class OrganizationOverview {
  /// Returns a new [OrganizationOverview] instance.
  OrganizationOverview({
    required this.memberCount,

    required this.onlineMemberCount,

    required this.conversationCount,

    required this.messageCountLastDay,

    required this.storage,
  });

  @JsonKey(name: r'memberCount', required: true, includeIfNull: false)
  final int memberCount;

  @JsonKey(name: r'onlineMemberCount', required: true, includeIfNull: false)
  final int onlineMemberCount;

  @JsonKey(name: r'conversationCount', required: true, includeIfNull: false)
  final int conversationCount;

  /// Of the last 24 hours.
  @JsonKey(name: r'messageCountLastDay', required: true, includeIfNull: false)
  final int messageCountLastDay;

  @JsonKey(name: r'storage', required: true, includeIfNull: false)
  final OrganizationStorage storage;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is OrganizationOverview &&
          other.memberCount == memberCount &&
          other.onlineMemberCount == onlineMemberCount &&
          other.conversationCount == conversationCount &&
          other.messageCountLastDay == messageCountLastDay &&
          other.storage == storage;

  @override
  int get hashCode =>
      memberCount.hashCode +
      onlineMemberCount.hashCode +
      conversationCount.hashCode +
      messageCountLastDay.hashCode +
      storage.hashCode;

  factory OrganizationOverview.fromJson(Map<String, dynamic> json) =>
      _$OrganizationOverviewFromJson(json);

  Map<String, dynamic> toJson() => _$OrganizationOverviewToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
