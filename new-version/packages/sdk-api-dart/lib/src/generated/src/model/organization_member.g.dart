// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'organization_member.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OrganizationMember _$OrganizationMemberFromJson(Map<String, dynamic> json) =>
    $checkedCreate('OrganizationMember', json, ($checkedConvert) {
      $checkKeys(
        json,
        requiredKeys: const [
          'userId',
          'name',
          'email',
          'role',
          'banned',
          'createdAt',
        ],
      );
      final val = OrganizationMember(
        userId: $checkedConvert('userId', (v) => v as String),
        name: $checkedConvert('name', (v) => v as String),
        email: $checkedConvert('email', (v) => v as String),
        role: $checkedConvert(
          'role',
          (v) => $enumDecode(
            _$OrganizationRoleEnumMap,
            v,
            unknownValue: OrganizationRole.unknownDefaultOpenApi,
          ),
        ),
        banned: $checkedConvert('banned', (v) => v as bool),
        createdAt: $checkedConvert(
          'createdAt',
          (v) => DateTime.parse(v as String),
        ),
      );
      return val;
    });

Map<String, dynamic> _$OrganizationMemberToJson(OrganizationMember instance) =>
    <String, dynamic>{
      'userId': instance.userId,
      'name': instance.name,
      'email': instance.email,
      'role': _$OrganizationRoleEnumMap[instance.role]!,
      'banned': instance.banned,
      'createdAt': instance.createdAt.toIso8601String(),
    };

const _$OrganizationRoleEnumMap = {
  OrganizationRole.OWNER: 'OWNER',
  OrganizationRole.ADMIN: 'ADMIN',
  OrganizationRole.MEMBER: 'MEMBER',
  OrganizationRole.unknownDefaultOpenApi: 'unknown_default_open_api',
};
