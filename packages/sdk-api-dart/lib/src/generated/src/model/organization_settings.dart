//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'organization_settings.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class OrganizationSettings {
  /// Returns a new [OrganizationSettings] instance.
  OrganizationSettings({
    required this.singleDevice,

    required this.maxUploadSizeBytes,

    required this.callsEnabled,

    required this.videoEnabled,

    required this.groupCallsEnabled,

    required this.screenSharingEnabled,

    required this.maxCallParticipants,

    required this.recordingEnabled,

    this.recordingChangedAt,

    required this.recordingRetentionDays,

    required this.groupCallsAvailable,

    required this.recordingAvailable,

    required this.secondStepRequired,

    required this.isReadOnly,
  });

  /// A new login ends the other logins of the same person.
  @JsonKey(name: r'singleDevice', required: true, includeIfNull: false)
  final bool singleDevice;

  @JsonKey(name: r'maxUploadSizeBytes', required: true, includeIfNull: false)
  final int maxUploadSizeBytes;

  @JsonKey(name: r'callsEnabled', required: true, includeIfNull: false)
  final bool callsEnabled;

  @JsonKey(name: r'videoEnabled', required: true, includeIfNull: false)
  final bool videoEnabled;

  @JsonKey(name: r'groupCallsEnabled', required: true, includeIfNull: false)
  final bool groupCallsEnabled;

  @JsonKey(name: r'screenSharingEnabled', required: true, includeIfNull: false)
  final bool screenSharingEnabled;

  @JsonKey(name: r'maxCallParticipants', required: true, includeIfNull: false)
  final int maxCallParticipants;

  /// Every call is recorded, and goes through the media server.
  @JsonKey(name: r'recordingEnabled', required: true, includeIfNull: false)
  final bool recordingEnabled;

  /// When `recordingEnabled` changed last. Missing when it never did.
  @JsonKey(name: r'recordingChangedAt', required: false, includeIfNull: false)
  final DateTime? recordingChangedAt;

  /// Recordings are deleted after so many days. `null`: they are kept for ever.
  @JsonKey(name: r'recordingRetentionDays', required: true, includeIfNull: true)
  final int? recordingRetentionDays;

  /// The server has a media server. Without one the apps don't offer group calls.
  @JsonKey(name: r'groupCallsAvailable', required: true, includeIfNull: false)
  final bool groupCallsAvailable;

  /// The server can record, and the plan has it. Without both `recordingEnabled` is `false` and can't be switched on.
  @JsonKey(name: r'recordingAvailable', required: true, includeIfNull: false)
  final bool recordingAvailable;

  /// Everybody here needs a second step at the login. Who has none gets `SECOND_STEP_REQUIRED` until they set one up.
  @JsonKey(name: r'secondStepRequired', required: true, includeIfNull: false)
  final bool secondStepRequired;

  /// The plan has ended: everything can be read, and changes are refused with `SUBSCRIPTION_ENDED`.
  @JsonKey(name: r'isReadOnly', required: true, includeIfNull: false)
  final bool isReadOnly;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is OrganizationSettings &&
          other.singleDevice == singleDevice &&
          other.maxUploadSizeBytes == maxUploadSizeBytes &&
          other.callsEnabled == callsEnabled &&
          other.videoEnabled == videoEnabled &&
          other.groupCallsEnabled == groupCallsEnabled &&
          other.screenSharingEnabled == screenSharingEnabled &&
          other.maxCallParticipants == maxCallParticipants &&
          other.recordingEnabled == recordingEnabled &&
          other.recordingChangedAt == recordingChangedAt &&
          other.recordingRetentionDays == recordingRetentionDays &&
          other.groupCallsAvailable == groupCallsAvailable &&
          other.recordingAvailable == recordingAvailable &&
          other.secondStepRequired == secondStepRequired &&
          other.isReadOnly == isReadOnly;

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
      recordingChangedAt.hashCode +
      (recordingRetentionDays == null ? 0 : recordingRetentionDays.hashCode) +
      groupCallsAvailable.hashCode +
      recordingAvailable.hashCode +
      secondStepRequired.hashCode +
      isReadOnly.hashCode;

  factory OrganizationSettings.fromJson(Map<String, dynamic> json) =>
      _$OrganizationSettingsFromJson(json);

  Map<String, dynamic> toJson() => _$OrganizationSettingsToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
