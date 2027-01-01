// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'recording_access.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RecordingAccess _$RecordingAccessFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('RecordingAccess', json, ($checkedConvert) {
  $checkKeys(
    json,
    requiredKeys: const ['id', 'recordingId', 'person', 'action', 'createdAt'],
  );
  final val = RecordingAccess(
    id: $checkedConvert('id', (v) => v as String),
    recordingId: $checkedConvert('recordingId', (v) => v as String),
    person: $checkedConvert(
      'person',
      (v) => Person.fromJson(v as Map<String, dynamic>),
    ),
    action: $checkedConvert(
      'action',
      (v) => $enumDecode(
        _$RecordingAccessActionEnumMap,
        v,
        unknownValue: RecordingAccessAction.unknownDefaultOpenApi,
      ),
    ),
    createdAt: $checkedConvert('createdAt', (v) => DateTime.parse(v as String)),
  );
  return val;
});

Map<String, dynamic> _$RecordingAccessToJson(RecordingAccess instance) =>
    <String, dynamic>{
      'id': instance.id,
      'recordingId': instance.recordingId,
      'person': instance.person.toJson(),
      'action': _$RecordingAccessActionEnumMap[instance.action]!,
      'createdAt': instance.createdAt.toIso8601String(),
    };

const _$RecordingAccessActionEnumMap = {
  RecordingAccessAction.PLAY: 'PLAY',
  RecordingAccessAction.DOWNLOAD: 'DOWNLOAD',
  RecordingAccessAction.DELETE: 'DELETE',
  RecordingAccessAction.unknownDefaultOpenApi: 'unknown_default_open_api',
};
