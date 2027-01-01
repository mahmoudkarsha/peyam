//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/invited_role.dart';
import 'package:sdk_api/src/generated/src/model/organization_invitation_status.dart';
import 'package:sdk_api/src/generated/src/model/created_account_invitation_invited_by.dart';
import 'package:json_annotation/json_annotation.dart';

part 'organization_invitation.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class OrganizationInvitation {
  /// Returns a new [OrganizationInvitation] instance.
  OrganizationInvitation({
    required this.id,

    required this.email,

    required this.role,

    required this.locale,

    required this.status,

    required this.invitedBy,

    required this.expiresAt,

    required this.createdAt,
  });

  @JsonKey(name: r'id', required: true, includeIfNull: false)
  final String id;

  @JsonKey(name: r'email', required: true, includeIfNull: false)
  final String email;

  @JsonKey(
    name: r'role',
    required: true,
    includeIfNull: false,
    unknownEnumValue: InvitedRole.unknownDefaultOpenApi,
  )
  final InvitedRole role;

  /// A language of the apps and the emails, as ISO 639 writes it: Kurdish, Arabic, Turkish and English.
  @JsonKey(name: r'locale', required: true, includeIfNull: true)
  final Object? locale;

  @JsonKey(
    name: r'status',
    required: true,
    includeIfNull: false,
    unknownEnumValue: OrganizationInvitationStatus.unknownDefaultOpenApi,
  )
  final OrganizationInvitationStatus status;

  @JsonKey(name: r'invitedBy', required: true, includeIfNull: false)
  final CreatedAccountInvitationInvitedBy invitedBy;

  @JsonKey(name: r'expiresAt', required: true, includeIfNull: false)
  final DateTime expiresAt;

  @JsonKey(name: r'createdAt', required: true, includeIfNull: false)
  final DateTime createdAt;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is OrganizationInvitation &&
          other.id == id &&
          other.email == email &&
          other.role == role &&
          other.locale == locale &&
          other.status == status &&
          other.invitedBy == invitedBy &&
          other.expiresAt == expiresAt &&
          other.createdAt == createdAt;

  @override
  int get hashCode =>
      id.hashCode +
      email.hashCode +
      role.hashCode +
      (locale == null ? 0 : locale.hashCode) +
      status.hashCode +
      invitedBy.hashCode +
      expiresAt.hashCode +
      createdAt.hashCode;

  factory OrganizationInvitation.fromJson(Map<String, dynamic> json) =>
      _$OrganizationInvitationFromJson(json);

  Map<String, dynamic> toJson() => _$OrganizationInvitationToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
