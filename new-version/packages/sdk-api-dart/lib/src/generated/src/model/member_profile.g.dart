// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'member_profile.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MemberProfile _$MemberProfileFromJson(Map<String, dynamic> json) =>
    $checkedCreate('MemberProfile', json, ($checkedConvert) {
      $checkKeys(
        json,
        requiredKeys: const ['userId', 'name', 'role', 'online'],
      );
      final val = MemberProfile(
        userId: $checkedConvert('userId', (v) => v as String),
        name: $checkedConvert('name', (v) => v as String),
        handle: $checkedConvert('handle', (v) => v as String?),
        pictureFileId: $checkedConvert('pictureFileId', (v) => v as String?),
        role: $checkedConvert(
          'role',
          (v) => $enumDecode(
            _$MemberRoleEnumMap,
            v,
            unknownValue: MemberRole.unknownDefaultOpenApi,
          ),
        ),
        bio: $checkedConvert('bio', (v) => v as String?),
        online: $checkedConvert('online', (v) => v as bool),
        lastSeenAt: $checkedConvert(
          'lastSeenAt',
          (v) => v == null ? null : DateTime.parse(v as String),
        ),
      );
      return val;
    });

Map<String, dynamic> _$MemberProfileToJson(MemberProfile instance) =>
    <String, dynamic>{
      'userId': instance.userId,
      'name': instance.name,
      'handle': ?instance.handle,
      'pictureFileId': ?instance.pictureFileId,
      'role': _$MemberRoleEnumMap[instance.role]!,
      'bio': ?instance.bio,
      'online': instance.online,
      'lastSeenAt': ?instance.lastSeenAt?.toIso8601String(),
    };

const _$MemberRoleEnumMap = {
  MemberRole.OWNER: 'OWNER',
  MemberRole.ADMIN: 'ADMIN',
  MemberRole.MEMBER: 'MEMBER',
  MemberRole.unknownDefaultOpenApi: 'unknown_default_open_api',
};
