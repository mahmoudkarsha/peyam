// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'message_quote.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MessageQuote _$MessageQuoteFromJson(Map<String, dynamic> json) =>
    $checkedCreate('MessageQuote', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['id', 'number', 'type']);
      final val = MessageQuote(
        id: $checkedConvert('id', (v) => v as String),
        number: $checkedConvert('number', (v) => (v as num).toInt()),
        sender: $checkedConvert(
          'sender',
          (v) => v == null ? null : Person.fromJson(v as Map<String, dynamic>),
        ),
        type: $checkedConvert(
          'type',
          (v) => $enumDecode(
            _$MessageTypeEnumMap,
            v,
            unknownValue: MessageType.unknownDefaultOpenApi,
          ),
        ),
        text: $checkedConvert('text', (v) => v as String?),
      );
      return val;
    });

Map<String, dynamic> _$MessageQuoteToJson(MessageQuote instance) =>
    <String, dynamic>{
      'id': instance.id,
      'number': instance.number,
      'sender': ?instance.sender?.toJson(),
      'type': _$MessageTypeEnumMap[instance.type]!,
      'text': ?instance.text,
    };

const _$MessageTypeEnumMap = {
  MessageType.TEXT: 'TEXT',
  MessageType.FILE: 'FILE',
  MessageType.IMAGE: 'IMAGE',
  MessageType.AUDIO: 'AUDIO',
  MessageType.VOICE: 'VOICE',
  MessageType.VIDEO: 'VIDEO',
  MessageType.LIKE: 'LIKE',
  MessageType.CALL: 'CALL',
  MessageType.unknownDefaultOpenApi: 'unknown_default_open_api',
};
