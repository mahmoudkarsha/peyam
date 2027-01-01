//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'account_invitation_invited_by.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class AccountInvitationInvitedBy {
  /// Returns a new [AccountInvitationInvitedBy] instance.
  AccountInvitationInvitedBy({required this.id, required this.name});

  @JsonKey(name: r'id', required: true, includeIfNull: false)
  final String id;

  @JsonKey(name: r'name', required: true, includeIfNull: false)
  final String name;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is AccountInvitationInvitedBy &&
          other.id == id &&
          other.name == name;

  @override
  int get hashCode => id.hashCode + name.hashCode;

  factory AccountInvitationInvitedBy.fromJson(Map<String, dynamic> json) =>
      _$AccountInvitationInvitedByFromJson(json);

  Map<String, dynamic> toJson() => _$AccountInvitationInvitedByToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
