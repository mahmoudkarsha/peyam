// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'organization_invitation.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OrganizationInvitation _$OrganizationInvitationFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('OrganizationInvitation', json, ($checkedConvert) {
  $checkKeys(
    json,
    requiredKeys: const [
      'id',
      'email',
      'role',
      'locale',
      'status',
      'invitedBy',
      'expiresAt',
      'createdAt',
    ],
  );
  final val = OrganizationInvitation(
    id: $checkedConvert('id', (v) => v as String),
    email: $checkedConvert('email', (v) => v as String),
    role: $checkedConvert(
      'role',
      (v) => $enumDecode(
        _$InvitedRoleEnumMap,
        v,
        unknownValue: InvitedRole.unknownDefaultOpenApi,
      ),
    ),
    locale: $checkedConvert('locale', (v) => v),
    status: $checkedConvert(
      'status',
      (v) => $enumDecode(
        _$OrganizationInvitationStatusEnumMap,
        v,
        unknownValue: OrganizationInvitationStatus.unknownDefaultOpenApi,
      ),
    ),
    invitedBy: $checkedConvert(
      'invitedBy',
      (v) =>
          CreatedAccountInvitationInvitedBy.fromJson(v as Map<String, dynamic>),
    ),
    expiresAt: $checkedConvert('expiresAt', (v) => DateTime.parse(v as String)),
    createdAt: $checkedConvert('createdAt', (v) => DateTime.parse(v as String)),
  );
  return val;
});

Map<String, dynamic> _$OrganizationInvitationToJson(
  OrganizationInvitation instance,
) => <String, dynamic>{
  'id': instance.id,
  'email': instance.email,
  'role': _$InvitedRoleEnumMap[instance.role]!,
  'locale': instance.locale,
  'status': _$OrganizationInvitationStatusEnumMap[instance.status]!,
  'invitedBy': instance.invitedBy.toJson(),
  'expiresAt': instance.expiresAt.toIso8601String(),
  'createdAt': instance.createdAt.toIso8601String(),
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
