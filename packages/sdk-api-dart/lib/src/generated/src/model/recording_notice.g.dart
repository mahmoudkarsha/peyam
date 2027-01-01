// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'recording_notice.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RecordingNotice _$RecordingNoticeFromJson(Map<String, dynamic> json) =>
    $checkedCreate('RecordingNotice', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['status', 'recordingEnabled']);
      final val = RecordingNotice(
        status: $checkedConvert(
          'status',
          (v) => $enumDecode(
            _$RecordingNoticeStatusEnumMap,
            v,
            unknownValue: RecordingNoticeStatus.unknownDefaultOpenApi,
          ),
        ),
        recordingEnabled: $checkedConvert('recordingEnabled', (v) => v as bool),
        changedAt: $checkedConvert(
          'changedAt',
          (v) => v == null ? null : DateTime.parse(v as String),
        ),
      );
      return val;
    });

Map<String, dynamic> _$RecordingNoticeToJson(RecordingNotice instance) =>
    <String, dynamic>{
      'status': _$RecordingNoticeStatusEnumMap[instance.status]!,
      'recordingEnabled': instance.recordingEnabled,
      'changedAt': ?instance.changedAt?.toIso8601String(),
    };

const _$RecordingNoticeStatusEnumMap = {
  RecordingNoticeStatus.NONE: 'NONE',
  RecordingNoticeStatus.PENDING: 'PENDING',
  RecordingNoticeStatus.CONFIRMED: 'CONFIRMED',
  RecordingNoticeStatus.unknownDefaultOpenApi: 'unknown_default_open_api',
};
