// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'conversation.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Conversation _$ConversationFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('Conversation', json, ($checkedConvert) {
  $checkKeys(
    json,
    requiredKeys: const [
      'id',
      'type',
      'myRole',
      'memberCount',
      'lastNumber',
      'unreadCount',
      'myDeliveredNumber',
      'myReadNumber',
      'lastActivityAt',
      'createdAt',
    ],
  );
  final val = Conversation(
    id: $checkedConvert('id', (v) => v as String),
    type: $checkedConvert(
      'type',
      (v) => $enumDecode(
        _$ConversationTypeEnumMap,
        v,
        unknownValue: ConversationType.unknownDefaultOpenApi,
      ),
    ),
    name: $checkedConvert('name', (v) => v as String?),
    pictureFileId: $checkedConvert('pictureFileId', (v) => v as String?),
    otherMember: $checkedConvert(
      'otherMember',
      (v) => v == null ? null : Person.fromJson(v as Map<String, dynamic>),
    ),
    createdByUserId: $checkedConvert('createdByUserId', (v) => v as String?),
    myRole: $checkedConvert(
      'myRole',
      (v) => $enumDecode(
        _$ConversationRoleEnumMap,
        v,
        unknownValue: ConversationRole.unknownDefaultOpenApi,
      ),
    ),
    memberCount: $checkedConvert('memberCount', (v) => (v as num).toInt()),
    lastNumber: $checkedConvert('lastNumber', (v) => (v as num).toInt()),
    lastMessage: $checkedConvert(
      'lastMessage',
      (v) => v == null ? null : Message.fromJson(v as Map<String, dynamic>),
    ),
    unreadCount: $checkedConvert('unreadCount', (v) => (v as num).toInt()),
    myDeliveredNumber: $checkedConvert(
      'myDeliveredNumber',
      (v) => (v as num).toInt(),
    ),
    myReadNumber: $checkedConvert('myReadNumber', (v) => (v as num).toInt()),
    deliveredToAllNumber: $checkedConvert(
      'deliveredToAllNumber',
      (v) => (v as num?)?.toInt(),
    ),
    readByAllNumber: $checkedConvert(
      'readByAllNumber',
      (v) => (v as num?)?.toInt(),
    ),
    lastActivityAt: $checkedConvert(
      'lastActivityAt',
      (v) => DateTime.parse(v as String),
    ),
    createdAt: $checkedConvert('createdAt', (v) => DateTime.parse(v as String)),
  );
  return val;
});

Map<String, dynamic> _$ConversationToJson(Conversation instance) =>
    <String, dynamic>{
      'id': instance.id,
      'type': _$ConversationTypeEnumMap[instance.type]!,
      'name': ?instance.name,
      'pictureFileId': ?instance.pictureFileId,
      'otherMember': ?instance.otherMember?.toJson(),
      'createdByUserId': ?instance.createdByUserId,
      'myRole': _$ConversationRoleEnumMap[instance.myRole]!,
      'memberCount': instance.memberCount,
      'lastNumber': instance.lastNumber,
      'lastMessage': ?instance.lastMessage?.toJson(),
      'unreadCount': instance.unreadCount,
      'myDeliveredNumber': instance.myDeliveredNumber,
      'myReadNumber': instance.myReadNumber,
      'deliveredToAllNumber': ?instance.deliveredToAllNumber,
      'readByAllNumber': ?instance.readByAllNumber,
      'lastActivityAt': instance.lastActivityAt.toIso8601String(),
      'createdAt': instance.createdAt.toIso8601String(),
    };

const _$ConversationTypeEnumMap = {
  ConversationType.DIRECT: 'DIRECT',
  ConversationType.GROUP: 'GROUP',
  ConversationType.CHANNEL: 'CHANNEL',
  ConversationType.unknownDefaultOpenApi: 'unknown_default_open_api',
};

const _$ConversationRoleEnumMap = {
  ConversationRole.ADMIN: 'ADMIN',
  ConversationRole.MEMBER: 'MEMBER',
  ConversationRole.unknownDefaultOpenApi: 'unknown_default_open_api',
};
