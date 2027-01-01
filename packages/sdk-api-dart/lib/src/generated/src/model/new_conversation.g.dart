// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'new_conversation.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NewConversation _$NewConversationFromJson(Map<String, dynamic> json) =>
    $checkedCreate('NewConversation', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['type', 'name', 'memberUserIds']);
      final val = NewConversation(
        type: $checkedConvert(
          'type',
          (v) => $enumDecode(
            _$NewConversationTypeEnumMap,
            v,
            unknownValue: NewConversationType.unknownDefaultOpenApi,
          ),
        ),
        name: $checkedConvert('name', (v) => v as String),
        memberUserIds: $checkedConvert(
          'memberUserIds',
          (v) => (v as List<dynamic>).map((e) => e as String).toSet(),
        ),
        pictureFileId: $checkedConvert('pictureFileId', (v) => v as String?),
      );
      return val;
    });

Map<String, dynamic> _$NewConversationToJson(NewConversation instance) =>
    <String, dynamic>{
      'type': _$NewConversationTypeEnumMap[instance.type]!,
      'name': instance.name,
      'memberUserIds': instance.memberUserIds.toList(),
      'pictureFileId': ?instance.pictureFileId,
    };

const _$NewConversationTypeEnumMap = {
  NewConversationType.GROUP: 'GROUP',
  NewConversationType.CHANNEL: 'CHANNEL',
  NewConversationType.unknownDefaultOpenApi: 'unknown_default_open_api',
};
