//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'organization_settings_changes.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class OrganizationSettingsChanges {
  /// Returns a new [OrganizationSettingsChanges] instance.
  OrganizationSettingsChanges({
    this.singleDevice,

    this.maxUploadSizeBytes,

    this.callsEnabled,

    this.videoEnabled,

    this.groupCallsEnabled,

    this.screenSharingEnabled,

    this.maxCallParticipants,

    this.recordingEnabled,

    this.recordingRetentionDays,

    this.secondStepRequired,
  });

  @JsonKey(name: r'singleDevice', required: false, includeIfNull: false)
  final bool? singleDevice;

  /// 1 MiB to 2 GiB. The server may allow less: `ORGANIZATION_UPLOAD_LIMIT_TOO_HIGH`.
  // minimum: 1048576
  // maximum: 2147483648
  @JsonKey(name: r'maxUploadSizeBytes', required: false, includeIfNull: false)
  final int? maxUploadSizeBytes;

  @JsonKey(name: r'callsEnabled', required: false, includeIfNull: false)
  final bool? callsEnabled;

  @JsonKey(name: r'videoEnabled', required: false, includeIfNull: false)
  final bool? videoEnabled;

  @JsonKey(name: r'groupCallsEnabled', required: false, includeIfNull: false)
  final bool? groupCallsEnabled;

  @JsonKey(name: r'screenSharingEnabled', required: false, includeIfNull: false)
  final bool? screenSharingEnabled;

  // minimum: 2
  // maximum: 200
  @JsonKey(name: r'maxCallParticipants', required: false, includeIfNull: false)
  final int? maxCallParticipants;

  @JsonKey(name: r'recordingEnabled', required: false, includeIfNull: false)
  final bool? recordingEnabled;

  /// `null` keeps recordings for ever.
  // minimum: 1
  // maximum: 3650
  @JsonKey(
    name: r'recordingRetentionDays',
    required: false,
    includeIfNull: false,
  )
  final int? recordingRetentionDays;

  /// Only who has a second step themselves can switch it on (`SECOND_FACTOR_NEEDED`).
  @JsonKey(name: r'secondStepRequired', required: false, includeIfNull: false)
  final bool? secondStepRequired;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is OrganizationSettingsChanges &&
          other.singleDevice == singleDevice &&
          other.maxUploadSizeBytes == maxUploadSizeBytes &&
          other.callsEnabled == callsEnabled &&
          other.videoEnabled == videoEnabled &&
          other.groupCallsEnabled == groupCallsEnabled &&
          other.screenSharingEnabled == screenSharingEnabled &&
          other.maxCallParticipants == maxCallParticipants &&
          other.recordingEnabled == recordingEnabled &&
          other.recordingRetentionDays == recordingRetentionDays &&
          other.secondStepRequired == secondStepRequired;

  @override
  int get hashCode =>
      singleDevice.hashCode +
      maxUploadSizeBytes.hashCode +
      callsEnabled.hashCode +
      videoEnabled.hashCode +
      groupCallsEnabled.hashCode +
      screenSharingEnabled.hashCode +
      maxCallParticipants.hashCode +
      recordingEnabled.hashCode +
      (recordingRetentionDays == null ? 0 : recordingRetentionDays.hashCode) +
      secondStepRequired.hashCode;

  factory OrganizationSettingsChanges.fromJson(Map<String, dynamic> json) =>
      _$OrganizationSettingsChangesFromJson(json);

  Map<String, dynamic> toJson() => _$OrganizationSettingsChangesToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
