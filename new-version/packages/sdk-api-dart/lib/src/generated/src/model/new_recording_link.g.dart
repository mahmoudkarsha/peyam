// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'new_recording_link.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NewRecordingLink _$NewRecordingLinkFromJson(Map<String, dynamic> json) =>
    $checkedCreate('NewRecordingLink', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['use']);
      final val = NewRecordingLink(
        use: $checkedConvert(
          'use',
          (v) => $enumDecode(
            _$RecordingUseEnumMap,
            v,
            unknownValue: RecordingUse.unknownDefaultOpenApi,
          ),
        ),
      );
      return val;
    });

Map<String, dynamic> _$NewRecordingLinkToJson(NewRecordingLink instance) =>
    <String, dynamic>{'use': _$RecordingUseEnumMap[instance.use]!};

const _$RecordingUseEnumMap = {
  RecordingUse.PLAY: 'PLAY',
  RecordingUse.DOWNLOAD: 'DOWNLOAD',
  RecordingUse.unknownDefaultOpenApi: 'unknown_default_open_api',
};
