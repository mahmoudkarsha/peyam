//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/recording_notice_status.dart';
import 'package:json_annotation/json_annotation.dart';

part 'recording_notice.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class RecordingNotice {
  /// Returns a new [RecordingNotice] instance.
  RecordingNotice({
    required this.status,

    required this.recordingEnabled,

    this.changedAt,
  });

  @JsonKey(
    name: r'status',
    required: true,
    includeIfNull: false,
    unknownEnumValue: RecordingNoticeStatus.unknownDefaultOpenApi,
  )
  final RecordingNoticeStatus status;

  @JsonKey(name: r'recordingEnabled', required: true, includeIfNull: false)
  final bool recordingEnabled;

  /// When recording was switched on or off. Send it back to confirm. Missing with `NONE`.
  @JsonKey(name: r'changedAt', required: false, includeIfNull: false)
  final DateTime? changedAt;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is RecordingNotice &&
          other.status == status &&
          other.recordingEnabled == recordingEnabled &&
          other.changedAt == changedAt;

  @override
  int get hashCode =>
      status.hashCode + recordingEnabled.hashCode + changedAt.hashCode;

  factory RecordingNotice.fromJson(Map<String, dynamic> json) =>
      _$RecordingNoticeFromJson(json);

  Map<String, dynamic> toJson() => _$RecordingNoticeToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
