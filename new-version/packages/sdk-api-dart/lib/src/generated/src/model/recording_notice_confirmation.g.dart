// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'recording_notice_confirmation.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RecordingNoticeConfirmation _$RecordingNoticeConfirmationFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('RecordingNoticeConfirmation', json, ($checkedConvert) {
  $checkKeys(json, requiredKeys: const ['changedAt']);
  final val = RecordingNoticeConfirmation(
    changedAt: $checkedConvert('changedAt', (v) => DateTime.parse(v as String)),
  );
  return val;
});

Map<String, dynamic> _$RecordingNoticeConfirmationToJson(
  RecordingNoticeConfirmation instance,
) => <String, dynamic>{'changedAt': instance.changedAt.toIso8601String()};
