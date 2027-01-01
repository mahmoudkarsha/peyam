//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/organization_invitation.dart';
import 'package:json_annotation/json_annotation.dart';

part 'organization_invitation_list.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class OrganizationInvitationList {
  /// Returns a new [OrganizationInvitationList] instance.
  OrganizationInvitationList({required this.items, this.nextCursor});

  @JsonKey(name: r'items', required: true, includeIfNull: false)
  final List<OrganizationInvitation> items;

  /// Missing on the last page.
  @JsonKey(name: r'nextCursor', required: false, includeIfNull: false)
  final String? nextCursor;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is OrganizationInvitationList &&
          other.items == items &&
          other.nextCursor == nextCursor;

  @override
  int get hashCode => items.hashCode + nextCursor.hashCode;

  factory OrganizationInvitationList.fromJson(Map<String, dynamic> json) =>
      _$OrganizationInvitationListFromJson(json);

  Map<String, dynamic> toJson() => _$OrganizationInvitationListToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
