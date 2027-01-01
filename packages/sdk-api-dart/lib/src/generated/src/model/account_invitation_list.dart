//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/account_invitation.dart';
import 'package:json_annotation/json_annotation.dart';

part 'account_invitation_list.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class AccountInvitationList {
  /// Returns a new [AccountInvitationList] instance.
  AccountInvitationList({required this.items, this.nextCursor});

  @JsonKey(name: r'items', required: true, includeIfNull: false)
  final List<AccountInvitation> items;

  /// Missing on the last page.
  @JsonKey(name: r'nextCursor', required: false, includeIfNull: false)
  final String? nextCursor;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is AccountInvitationList &&
          other.items == items &&
          other.nextCursor == nextCursor;

  @override
  int get hashCode => items.hashCode + nextCursor.hashCode;

  factory AccountInvitationList.fromJson(Map<String, dynamic> json) =>
      _$AccountInvitationListFromJson(json);

  Map<String, dynamic> toJson() => _$AccountInvitationListToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
