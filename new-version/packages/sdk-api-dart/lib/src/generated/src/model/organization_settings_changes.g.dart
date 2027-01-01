// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'organization_settings_changes.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OrganizationSettingsChanges _$OrganizationSettingsChangesFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('OrganizationSettingsChanges', json, ($checkedConvert) {
  final val = OrganizationSettingsChanges(
    singleDevice: $checkedConvert('singleDevice', (v) => v as bool?),
    maxUploadSizeBytes: $checkedConvert(
      'maxUploadSizeBytes',
      (v) => (v as num?)?.toInt(),
    ),
    callsEnabled: $checkedConvert('callsEnabled', (v) => v as bool?),
    videoEnabled: $checkedConvert('videoEnabled', (v) => v as bool?),
    groupCallsEnabled: $checkedConvert('groupCallsEnabled', (v) => v as bool?),
    screenSharingEnabled: $checkedConvert(
      'screenSharingEnabled',
      (v) => v as bool?,
    ),
    maxCallParticipants: $checkedConvert(
      'maxCallParticipants',
      (v) => (v as num?)?.toInt(),
    ),
    recordingEnabled: $checkedConvert('recordingEnabled', (v) => v as bool?),
    recordingRetentionDays: $checkedConvert(
      'recordingRetentionDays',
      (v) => (v as num?)?.toInt(),
    ),
    secondStepRequired: $checkedConvert(
      'secondStepRequired',
      (v) => v as bool?,
    ),
  );
  return val;
});

Map<String, dynamic> _$OrganizationSettingsChangesToJson(
  OrganizationSettingsChanges instance,
) => <String, dynamic>{
  'singleDevice': ?instance.singleDevice,
  'maxUploadSizeBytes': ?instance.maxUploadSizeBytes,
  'callsEnabled': ?instance.callsEnabled,
  'videoEnabled': ?instance.videoEnabled,
  'groupCallsEnabled': ?instance.groupCallsEnabled,
  'screenSharingEnabled': ?instance.screenSharingEnabled,
  'maxCallParticipants': ?instance.maxCallParticipants,
  'recordingEnabled': ?instance.recordingEnabled,
  'recordingRetentionDays': ?instance.recordingRetentionDays,
  'secondStepRequired': ?instance.secondStepRequired,
};
