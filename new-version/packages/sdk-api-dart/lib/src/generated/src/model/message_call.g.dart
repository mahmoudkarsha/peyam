// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'message_call.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MessageCall _$MessageCallFromJson(Map<String, dynamic> json) =>
    $checkedCreate('MessageCall', json, ($checkedConvert) {
      $checkKeys(
        json,
        requiredKeys: const [
          'callId',
          'video',
          'outcome',
          'durationSeconds',
          'recorded',
        ],
      );
      final val = MessageCall(
        callId: $checkedConvert('callId', (v) => v as String),
        video: $checkedConvert('video', (v) => v as bool),
        outcome: $checkedConvert(
          'outcome',
          (v) => $enumDecode(
            _$MessageCallOutcomeEnumMap,
            v,
            unknownValue: MessageCallOutcome.unknownDefaultOpenApi,
          ),
        ),
        durationSeconds: $checkedConvert(
          'durationSeconds',
          (v) => (v as num).toInt(),
        ),
        recorded: $checkedConvert('recorded', (v) => v as bool),
      );
      return val;
    });

Map<String, dynamic> _$MessageCallToJson(MessageCall instance) =>
    <String, dynamic>{
      'callId': instance.callId,
      'video': instance.video,
      'outcome': _$MessageCallOutcomeEnumMap[instance.outcome]!,
      'durationSeconds': instance.durationSeconds,
      'recorded': instance.recorded,
    };

const _$MessageCallOutcomeEnumMap = {
  MessageCallOutcome.COMPLETED: 'COMPLETED',
  MessageCallOutcome.MISSED: 'MISSED',
  MessageCallOutcome.unknownDefaultOpenApi: 'unknown_default_open_api',
};
