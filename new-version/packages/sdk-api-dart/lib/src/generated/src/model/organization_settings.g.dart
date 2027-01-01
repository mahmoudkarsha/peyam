// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'organization_settings.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OrganizationSettings _$OrganizationSettingsFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('OrganizationSettings', json, ($checkedConvert) {
  $checkKeys(
    json,
    requiredKeys: const [
      'singleDevice',
      'maxUploadSizeBytes',
      'callsEnabled',
      'videoEnabled',
      'groupCallsEnabled',
      'screenSharingEnabled',
      'maxCallParticipants',
      'recordingEnabled',
      'recordingRetentionDays',
      'groupCallsAvailable',
      'recordingAvailable',
      'secondStepRequired',
      'isReadOnly',
    ],
  );
  final val = OrganizationSettings(
    singleDevice: $checkedConvert('singleDevice', (v) => v as bool),
    maxUploadSizeBytes: $checkedConvert(
      'maxUploadSizeBytes',
      (v) => (v as num).toInt(),
    ),
    callsEnabled: $checkedConvert('callsEnabled', (v) => v as bool),
    videoEnabled: $checkedConvert('videoEnabled', (v) => v as bool),
    groupCallsEnabled: $checkedConvert('groupCallsEnabled', (v) => v as bool),
    screenSharingEnabled: $checkedConvert(
      'screenSharingEnabled',
      (v) => v as bool,
    ),
    maxCallParticipants: $checkedConvert(
      'maxCallParticipants',
      (v) => (v as num).toInt(),
    ),
    recordingEnabled: $checkedConvert('recordingEnabled', (v) => v as bool),
    recordingChangedAt: $checkedConvert(
      'recordingChangedAt',
      (v) => v == null ? null : DateTime.parse(v as String),
    ),
    recordingRetentionDays: $checkedConvert(
      'recordingRetentionDays',
      (v) => (v as num?)?.toInt(),
    ),
    groupCallsAvailable: $checkedConvert(
      'groupCallsAvailable',
      (v) => v as bool,
    ),
    recordingAvailable: $checkedConvert('recordingAvailable', (v) => v as bool),
    secondStepRequired: $checkedConvert('secondStepRequired', (v) => v as bool),
    isReadOnly: $checkedConvert('isReadOnly', (v) => v as bool),
  );
  return val;
});

Map<String, dynamic> _$OrganizationSettingsToJson(
  OrganizationSettings instance,
) => <String, dynamic>{
  'singleDevice': instance.singleDevice,
  'maxUploadSizeBytes': instance.maxUploadSizeBytes,
  'callsEnabled': instance.callsEnabled,
  'videoEnabled': instance.videoEnabled,
  'groupCallsEnabled': instance.groupCallsEnabled,
  'screenSharingEnabled': instance.screenSharingEnabled,
  'maxCallParticipants': instance.maxCallParticipants,
  'recordingEnabled': instance.recordingEnabled,
  'recordingChangedAt': ?instance.recordingChangedAt?.toIso8601String(),
  'recordingRetentionDays': instance.recordingRetentionDays,
  'groupCallsAvailable': instance.groupCallsAvailable,
  'recordingAvailable': instance.recordingAvailable,
  'secondStepRequired': instance.secondStepRequired,
  'isReadOnly': instance.isReadOnly,
};
