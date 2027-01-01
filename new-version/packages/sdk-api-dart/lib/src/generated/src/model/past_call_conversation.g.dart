// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'past_call_conversation.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PastCallConversation _$PastCallConversationFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('PastCallConversation', json, ($checkedConvert) {
  $checkKeys(json, requiredKeys: const ['id', 'type']);
  final val = PastCallConversation(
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
    otherMember: $checkedConvert(
      'otherMember',
      (v) => v == null ? null : Person.fromJson(v as Map<String, dynamic>),
    ),
  );
  return val;
});

Map<String, dynamic> _$PastCallConversationToJson(
  PastCallConversation instance,
) => <String, dynamic>{
  'id': instance.id,
  'type': _$ConversationTypeEnumMap[instance.type]!,
  'name': ?instance.name,
  'otherMember': ?instance.otherMember?.toJson(),
};

const _$ConversationTypeEnumMap = {
  ConversationType.DIRECT: 'DIRECT',
  ConversationType.GROUP: 'GROUP',
  ConversationType.CHANNEL: 'CHANNEL',
  ConversationType.unknownDefaultOpenApi: 'unknown_default_open_api',
};
