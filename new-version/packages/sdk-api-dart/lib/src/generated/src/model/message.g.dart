// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'message.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Message _$MessageFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('Message', json, ($checkedConvert) {
  $checkKeys(
    json,
    requiredKeys: const [
      'id',
      'clientMessageId',
      'conversationId',
      'number',
      'sender',
      'type',
      'createdAt',
      'changedAt',
    ],
  );
  final val = Message(
    id: $checkedConvert('id', (v) => v as String),
    clientMessageId: $checkedConvert('clientMessageId', (v) => v as String),
    conversationId: $checkedConvert('conversationId', (v) => v as String),
    number: $checkedConvert('number', (v) => (v as num).toInt()),
    sender: $checkedConvert(
      'sender',
      (v) => Person.fromJson(v as Map<String, dynamic>),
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
    file: $checkedConvert(
      'file',
      (v) => v == null ? null : MessageFile.fromJson(v as Map<String, dynamic>),
    ),
    call: $checkedConvert(
      'call',
      (v) => v == null ? null : MessageCall.fromJson(v as Map<String, dynamic>),
    ),
    replyTo: $checkedConvert(
      'replyTo',
      (v) =>
          v == null ? null : MessageQuote.fromJson(v as Map<String, dynamic>),
    ),
    createdAt: $checkedConvert('createdAt', (v) => DateTime.parse(v as String)),
    changedAt: $checkedConvert('changedAt', (v) => DateTime.parse(v as String)),
    editedAt: $checkedConvert(
      'editedAt',
      (v) => v == null ? null : DateTime.parse(v as String),
    ),
    deletedAt: $checkedConvert(
      'deletedAt',
      (v) => v == null ? null : DateTime.parse(v as String),
    ),
  );
  return val;
});

Map<String, dynamic> _$MessageToJson(Message instance) => <String, dynamic>{
  'id': instance.id,
  'clientMessageId': instance.clientMessageId,
  'conversationId': instance.conversationId,
  'number': instance.number,
  'sender': instance.sender.toJson(),
  'type': _$MessageTypeEnumMap[instance.type]!,
  'text': ?instance.text,
  'file': ?instance.file?.toJson(),
  'call': ?instance.call?.toJson(),
  'replyTo': ?instance.replyTo?.toJson(),
  'createdAt': instance.createdAt.toIso8601String(),
  'changedAt': instance.changedAt.toIso8601String(),
  'editedAt': ?instance.editedAt?.toIso8601String(),
  'deletedAt': ?instance.deletedAt?.toIso8601String(),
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
