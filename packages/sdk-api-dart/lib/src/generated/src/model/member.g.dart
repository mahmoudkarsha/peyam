// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'member.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Member _$MemberFromJson(Map<String, dynamic> json) => $checkedCreate(
  'Member',
  json,
  ($checkedConvert) {
    $checkKeys(
      json,
      requiredKeys: const [
        'userId',
        'name',
        'role',
        'online',
        'email',
        'createsGroups',
        'joinedAt',
      ],
    );
    final val = Member(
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
      email: $checkedConvert('email', (v) => v as String),
      createsGroups: $checkedConvert('createsGroups', (v) => v as bool),
      joinedAt: $checkedConvert('joinedAt', (v) => DateTime.parse(v as String)),
    );
    return val;
  },
);

Map<String, dynamic> _$MemberToJson(Member instance) => <String, dynamic>{
  'userId': instance.userId,
  'name': instance.name,
  'handle': ?instance.handle,
  'pictureFileId': ?instance.pictureFileId,
  'role': _$MemberRoleEnumMap[instance.role]!,
  'bio': ?instance.bio,
  'online': instance.online,
  'lastSeenAt': ?instance.lastSeenAt?.toIso8601String(),
  'email': instance.email,
  'createsGroups': instance.createsGroups,
  'joinedAt': instance.joinedAt.toIso8601String(),
};

const _$MemberRoleEnumMap = {
  MemberRole.OWNER: 'OWNER',
  MemberRole.ADMIN: 'ADMIN',
  MemberRole.MEMBER: 'MEMBER',
  MemberRole.unknownDefaultOpenApi: 'unknown_default_open_api',
};
