// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'exported_conversation.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ExportedConversation _$ExportedConversationFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('ExportedConversation', json, ($checkedConvert) {
  $checkKeys(json, requiredKeys: const ['id', 'type', 'members', 'createdAt']);
  final val = ExportedConversation(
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
    createdByUserId: $checkedConvert('createdByUserId', (v) => v as String?),
    members: $checkedConvert(
      'members',
      (v) => (v as List<dynamic>)
          .map((e) => ConversationMember.fromJson(e as Map<String, dynamic>))
          .toList(),
    ),
    createdAt: $checkedConvert('createdAt', (v) => DateTime.parse(v as String)),
  );
  return val;
});

Map<String, dynamic> _$ExportedConversationToJson(
  ExportedConversation instance,
) => <String, dynamic>{
  'id': instance.id,
  'type': _$ConversationTypeEnumMap[instance.type]!,
  'name': ?instance.name,
  'createdByUserId': ?instance.createdByUserId,
  'members': instance.members.map((e) => e.toJson()).toList(),
  'createdAt': instance.createdAt.toIso8601String(),
};

const _$ConversationTypeEnumMap = {
  ConversationType.DIRECT: 'DIRECT',
  ConversationType.GROUP: 'GROUP',
  ConversationType.CHANNEL: 'CHANNEL',
  ConversationType.unknownDefaultOpenApi: 'unknown_default_open_api',
};
