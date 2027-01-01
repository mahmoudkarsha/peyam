// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'new_organization_invitation.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NewOrganizationInvitation _$NewOrganizationInvitationFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('NewOrganizationInvitation', json, ($checkedConvert) {
  $checkKeys(json, requiredKeys: const ['email', 'role']);
  final val = NewOrganizationInvitation(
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
  );
  return val;
});

Map<String, dynamic> _$NewOrganizationInvitationToJson(
  NewOrganizationInvitation instance,
) => <String, dynamic>{
  'email': instance.email,
  'role': _$InvitedRoleEnumMap[instance.role]!,
  'locale': ?instance.locale,
};

const _$InvitedRoleEnumMap = {
  InvitedRole.ADMIN: 'ADMIN',
  InvitedRole.MEMBER: 'MEMBER',
  InvitedRole.unknownDefaultOpenApi: 'unknown_default_open_api',
};
