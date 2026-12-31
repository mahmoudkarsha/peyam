// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'new_message.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NewMessage _$NewMessageFromJson(Map<String, dynamic> json) =>
    $checkedCreate('NewMessage', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['clientMessageId', 'type']);
      final val = NewMessage(
        clientMessageId: $checkedConvert('clientMessageId', (v) => v as String),
        type: $checkedConvert(
          'type',
          (v) => $enumDecode(
            _$NewMessageTypeEnumMap,
            v,
            unknownValue: NewMessageType.unknownDefaultOpenApi,
          ),
        ),
        text: $checkedConvert('text', (v) => v as String?),
        fileId: $checkedConvert('fileId', (v) => v as String?),
        replyToMessageId: $checkedConvert(
          'replyToMessageId',
          (v) => v as String?,
        ),
      );
      return val;
    });

Map<String, dynamic> _$NewMessageToJson(NewMessage instance) =>
    <String, dynamic>{
      'clientMessageId': instance.clientMessageId,
      'type': _$NewMessageTypeEnumMap[instance.type]!,
      'text': ?instance.text,
      'fileId': ?instance.fileId,
      'replyToMessageId': ?instance.replyToMessageId,
    };

const _$NewMessageTypeEnumMap = {
  NewMessageType.TEXT: 'TEXT',
  NewMessageType.FILE: 'FILE',
  NewMessageType.IMAGE: 'IMAGE',
  NewMessageType.AUDIO: 'AUDIO',
  NewMessageType.VOICE: 'VOICE',
  NewMessageType.VIDEO: 'VIDEO',
  NewMessageType.LIKE: 'LIKE',
  NewMessageType.unknownDefaultOpenApi: 'unknown_default_open_api',
};
