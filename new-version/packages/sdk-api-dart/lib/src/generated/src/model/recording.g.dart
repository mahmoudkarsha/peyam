// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'recording.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Recording _$RecordingFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('Recording', json, ($checkedConvert) {
  $checkKeys(
    json,
    requiredKeys: const [
      'id',
      'callId',
      'conversationId',
      'conversationType',
      'video',
      'startedBy',
      'participants',
      'status',
      'startedAt',
    ],
  );
  final val = Recording(
    id: $checkedConvert('id', (v) => v as String),
    callId: $checkedConvert('callId', (v) => v as String),
    conversationId: $checkedConvert('conversationId', (v) => v as String),
    conversationType: $checkedConvert(
      'conversationType',
      (v) => $enumDecode(
        _$ConversationTypeEnumMap,
        v,
        unknownValue: ConversationType.unknownDefaultOpenApi,
      ),
    ),
    conversationName: $checkedConvert('conversationName', (v) => v as String?),
    video: $checkedConvert('video', (v) => v as bool),
    startedBy: $checkedConvert(
      'startedBy',
      (v) => Person.fromJson(v as Map<String, dynamic>),
    ),
    participants: $checkedConvert(
      'participants',
      (v) => (v as List<dynamic>)
          .map((e) => Person.fromJson(e as Map<String, dynamic>))
          .toList(),
    ),
    status: $checkedConvert(
      'status',
      (v) => $enumDecode(
        _$RecordingStatusEnumMap,
        v,
        unknownValue: RecordingStatus.unknownDefaultOpenApi,
      ),
    ),
    startedAt: $checkedConvert('startedAt', (v) => DateTime.parse(v as String)),
    endedAt: $checkedConvert(
      'endedAt',
      (v) => v == null ? null : DateTime.parse(v as String),
    ),
    durationSeconds: $checkedConvert(
      'durationSeconds',
      (v) => (v as num?)?.toInt(),
    ),
    contentType: $checkedConvert('contentType', (v) => v as String?),
    sizeBytes: $checkedConvert('sizeBytes', (v) => (v as num?)?.toInt()),
    expiresAt: $checkedConvert(
      'expiresAt',
      (v) => v == null ? null : DateTime.parse(v as String),
    ),
  );
  return val;
});

Map<String, dynamic> _$RecordingToJson(Recording instance) => <String, dynamic>{
  'id': instance.id,
  'callId': instance.callId,
  'conversationId': instance.conversationId,
  'conversationType': _$ConversationTypeEnumMap[instance.conversationType]!,
  'conversationName': ?instance.conversationName,
  'video': instance.video,
  'startedBy': instance.startedBy.toJson(),
  'participants': instance.participants.map((e) => e.toJson()).toList(),
  'status': _$RecordingStatusEnumMap[instance.status]!,
  'startedAt': instance.startedAt.toIso8601String(),
  'endedAt': ?instance.endedAt?.toIso8601String(),
  'durationSeconds': ?instance.durationSeconds,
  'contentType': ?instance.contentType,
  'sizeBytes': ?instance.sizeBytes,
  'expiresAt': ?instance.expiresAt?.toIso8601String(),
};

const _$ConversationTypeEnumMap = {
  ConversationType.DIRECT: 'DIRECT',
  ConversationType.GROUP: 'GROUP',
  ConversationType.CHANNEL: 'CHANNEL',
  ConversationType.unknownDefaultOpenApi: 'unknown_default_open_api',
};

const _$RecordingStatusEnumMap = {
  RecordingStatus.RECORDING: 'RECORDING',
  RecordingStatus.READY: 'READY',
  RecordingStatus.FAILED: 'FAILED',
  RecordingStatus.unknownDefaultOpenApi: 'unknown_default_open_api',
};
