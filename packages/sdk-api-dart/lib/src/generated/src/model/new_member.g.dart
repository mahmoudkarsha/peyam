// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'new_member.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NewMember _$NewMemberFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('NewMember', json, ($checkedConvert) {
  $checkKeys(
    json,
    requiredKeys: const ['name', 'email', 'role', 'temporaryPassword'],
  );
  final val = NewMember(
    name: $checkedConvert('name', (v) => v as String),
    email: $checkedConvert('email', (v) => v as String),
    role: $checkedConvert(
      'role',
      (v) => $enumDecode(
        _$MemberRoleEnumMap,
        v,
        unknownValue: MemberRole.unknownDefaultOpenApi,
      ),
    ),
    temporaryPassword: $checkedConvert('temporaryPassword', (v) => v as String),
    handle: $checkedConvert('handle', (v) => v as String?),
    createsGroups: $checkedConvert('createsGroups', (v) => v as bool? ?? false),
  );
  return val;
});

Map<String, dynamic> _$NewMemberToJson(NewMember instance) => <String, dynamic>{
  'name': instance.name,
  'email': instance.email,
  'role': _$MemberRoleEnumMap[instance.role]!,
  'temporaryPassword': instance.temporaryPassword,
  'handle': ?instance.handle,
  'createsGroups': ?instance.createsGroups,
};

const _$MemberRoleEnumMap = {
  MemberRole.OWNER: 'OWNER',
  MemberRole.ADMIN: 'ADMIN',
  MemberRole.MEMBER: 'MEMBER',
  MemberRole.unknownDefaultOpenApi: 'unknown_default_open_api',
};
