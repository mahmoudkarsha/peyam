//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/invited_role.dart';
import 'package:sdk_api/src/generated/src/model/organization_invitation_status.dart';
import 'package:json_annotation/json_annotation.dart';

part 'inspected_organization_invitation.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class InspectedOrganizationInvitation {
  /// Returns a new [InspectedOrganizationInvitation] instance.
  InspectedOrganizationInvitation({
    required this.organizationName,

    required this.invitedByName,

    required this.email,

    required this.role,

    required this.status,

    required this.expiresAt,

    required this.accountExists,
  });

  @JsonKey(name: r'organizationName', required: true, includeIfNull: false)
  final String organizationName;

  @JsonKey(name: r'invitedByName', required: true, includeIfNull: false)
  final String invitedByName;

  @JsonKey(name: r'email', required: true, includeIfNull: false)
  final String email;

  @JsonKey(
    name: r'role',
    required: true,
    includeIfNull: false,
    unknownEnumValue: InvitedRole.unknownDefaultOpenApi,
  )
  final InvitedRole role;

  @JsonKey(
    name: r'status',
    required: true,
    includeIfNull: false,
    unknownEnumValue: OrganizationInvitationStatus.unknownDefaultOpenApi,
  )
  final OrganizationInvitationStatus status;

  @JsonKey(name: r'expiresAt', required: true, includeIfNull: false)
  final DateTime expiresAt;

  /// The address has an account: they log in and accept. Else they sign up with the invitation.
  @JsonKey(name: r'accountExists', required: true, includeIfNull: false)
  final bool accountExists;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is InspectedOrganizationInvitation &&
          other.organizationName == organizationName &&
          other.invitedByName == invitedByName &&
          other.email == email &&
          other.role == role &&
          other.status == status &&
          other.expiresAt == expiresAt &&
          other.accountExists == accountExists;

  @override
  int get hashCode =>
      organizationName.hashCode +
      invitedByName.hashCode +
      email.hashCode +
      role.hashCode +
      status.hashCode +
      expiresAt.hashCode +
      accountExists.hashCode;

  factory InspectedOrganizationInvitation.fromJson(Map<String, dynamic> json) =>
      _$InspectedOrganizationInvitationFromJson(json);

  Map<String, dynamic> toJson() =>
      _$InspectedOrganizationInvitationToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
