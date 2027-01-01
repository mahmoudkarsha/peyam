// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'inspected_organization_invitation.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

InspectedOrganizationInvitation _$InspectedOrganizationInvitationFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('InspectedOrganizationInvitation', json, ($checkedConvert) {
  $checkKeys(
    json,
    requiredKeys: const [
      'organizationName',
      'invitedByName',
      'email',
      'role',
      'status',
      'expiresAt',
      'accountExists',
    ],
  );
  final val = InspectedOrganizationInvitation(
    organizationName: $checkedConvert('organizationName', (v) => v as String),
    invitedByName: $checkedConvert('invitedByName', (v) => v as String),
    email: $checkedConvert('email', (v) => v as String),
    role: $checkedConvert(
      'role',
      (v) => $enumDecode(
        _$InvitedRoleEnumMap,
        v,
        unknownValue: InvitedRole.unknownDefaultOpenApi,
      ),
    ),
    status: $checkedConvert(
      'status',
      (v) => $enumDecode(
        _$OrganizationInvitationStatusEnumMap,
        v,
        unknownValue: OrganizationInvitationStatus.unknownDefaultOpenApi,
      ),
    ),
    expiresAt: $checkedConvert('expiresAt', (v) => DateTime.parse(v as String)),
    accountExists: $checkedConvert('accountExists', (v) => v as bool),
  );
  return val;
});

Map<String, dynamic> _$InspectedOrganizationInvitationToJson(
  InspectedOrganizationInvitation instance,
) => <String, dynamic>{
  'organizationName': instance.organizationName,
  'invitedByName': instance.invitedByName,
  'email': instance.email,
  'role': _$InvitedRoleEnumMap[instance.role]!,
  'status': _$OrganizationInvitationStatusEnumMap[instance.status]!,
  'expiresAt': instance.expiresAt.toIso8601String(),
  'accountExists': instance.accountExists,
};

const _$InvitedRoleEnumMap = {
  InvitedRole.ADMIN: 'ADMIN',
  InvitedRole.MEMBER: 'MEMBER',
  InvitedRole.unknownDefaultOpenApi: 'unknown_default_open_api',
};

const _$OrganizationInvitationStatusEnumMap = {
  OrganizationInvitationStatus.PENDING: 'PENDING',
  OrganizationInvitationStatus.ACCEPTED: 'ACCEPTED',
  OrganizationInvitationStatus.EXPIRED: 'EXPIRED',
  OrganizationInvitationStatus.REVOKED: 'REVOKED',
  OrganizationInvitationStatus.unknownDefaultOpenApi:
      'unknown_default_open_api',
};
