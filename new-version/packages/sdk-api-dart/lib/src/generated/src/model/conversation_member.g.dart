// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'conversation_member.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ConversationMember _$ConversationMemberFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('ConversationMember', json, ($checkedConvert) {
  $checkKeys(json, requiredKeys: const ['userId', 'name', 'role', 'joinedAt']);
  final val = ConversationMember(
    userId: $checkedConvert('userId', (v) => v as String),
    name: $checkedConvert('name', (v) => v as String),
    handle: $checkedConvert('handle', (v) => v as String?),
    pictureFileId: $checkedConvert('pictureFileId', (v) => v as String?),
    role: $checkedConvert(
      'role',
      (v) => $enumDecode(
        _$ConversationRoleEnumMap,
        v,
        unknownValue: ConversationRole.unknownDefaultOpenApi,
      ),
    ),
    deliveredNumber: $checkedConvert(
      'deliveredNumber',
      (v) => (v as num?)?.toInt(),
    ),
    readNumber: $checkedConvert('readNumber', (v) => (v as num?)?.toInt()),
    joinedAt: $checkedConvert('joinedAt', (v) => DateTime.parse(v as String)),
  );
  return val;
});

Map<String, dynamic> _$ConversationMemberToJson(ConversationMember instance) =>
    <String, dynamic>{
      'userId': instance.userId,
      'name': instance.name,
      'handle': ?instance.handle,
      'pictureFileId': ?instance.pictureFileId,
      'role': _$ConversationRoleEnumMap[instance.role]!,
      'deliveredNumber': ?instance.deliveredNumber,
      'readNumber': ?instance.readNumber,
      'joinedAt': instance.joinedAt.toIso8601String(),
    };

const _$ConversationRoleEnumMap = {
  ConversationRole.ADMIN: 'ADMIN',
  ConversationRole.MEMBER: 'MEMBER',
  ConversationRole.unknownDefaultOpenApi: 'unknown_default_open_api',
};
