// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'past_call.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PastCall _$PastCallFromJson(Map<String, dynamic> json) =>
    $checkedCreate('PastCall', json, ($checkedConvert) {
      $checkKeys(
        json,
        requiredKeys: const [
          'id',
          'endedAt',
          'startedBy',
          'call',
          'conversation',
        ],
      );
      final val = PastCall(
        id: $checkedConvert('id', (v) => v as String),
        endedAt: $checkedConvert('endedAt', (v) => DateTime.parse(v as String)),
        startedBy: $checkedConvert(
          'startedBy',
          (v) => Person.fromJson(v as Map<String, dynamic>),
        ),
        call: $checkedConvert(
          'call',
          (v) => MessageCall.fromJson(v as Map<String, dynamic>),
        ),
        conversation: $checkedConvert(
          'conversation',
          (v) => PastCallConversation.fromJson(v as Map<String, dynamic>),
        ),
      );
      return val;
    });

Map<String, dynamic> _$PastCallToJson(PastCall instance) => <String, dynamic>{
  'id': instance.id,
  'endedAt': instance.endedAt.toIso8601String(),
  'startedBy': instance.startedBy.toJson(),
  'call': instance.call.toJson(),
  'conversation': instance.conversation.toJson(),
};
