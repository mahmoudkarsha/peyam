// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'member_changes.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MemberChanges _$MemberChangesFromJson(Map<String, dynamic> json) =>
    $checkedCreate('MemberChanges', json, ($checkedConvert) {
      final val = MemberChanges(
        handle: $checkedConvert('handle', (v) => v as String?),
        role: $checkedConvert(
          'role',
          (v) => $enumDecodeNullable(
            _$MemberRoleEnumMap,
            v,
            unknownValue: MemberRole.unknownDefaultOpenApi,
          ),
        ),
        createsGroups: $checkedConvert('createsGroups', (v) => v as bool?),
      );
      return val;
    });

Map<String, dynamic> _$MemberChangesToJson(MemberChanges instance) =>
    <String, dynamic>{
      'handle': ?instance.handle,
      'role': ?_$MemberRoleEnumMap[instance.role],
      'createsGroups': ?instance.createsGroups,
    };

const _$MemberRoleEnumMap = {
  MemberRole.OWNER: 'OWNER',
  MemberRole.ADMIN: 'ADMIN',
  MemberRole.MEMBER: 'MEMBER',
  MemberRole.unknownDefaultOpenApi: 'unknown_default_open_api',
};
