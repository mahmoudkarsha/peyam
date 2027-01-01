//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'created_account_invitation_invited_by.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class CreatedAccountInvitationInvitedBy {
  /// Returns a new [CreatedAccountInvitationInvitedBy] instance.
  CreatedAccountInvitationInvitedBy({required this.id, required this.name});

  @JsonKey(name: r'id', required: true, includeIfNull: false)
  final String id;

  @JsonKey(name: r'name', required: true, includeIfNull: false)
  final String name;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is CreatedAccountInvitationInvitedBy &&
          other.id == id &&
          other.name == name;

  @override
  int get hashCode => id.hashCode + name.hashCode;

  factory CreatedAccountInvitationInvitedBy.fromJson(
    Map<String, dynamic> json,
  ) => _$CreatedAccountInvitationInvitedByFromJson(json);

  Map<String, dynamic> toJson() =>
      _$CreatedAccountInvitationInvitedByToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
