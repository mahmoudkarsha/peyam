//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'recording_notice_confirmation.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class RecordingNoticeConfirmation {
  /// Returns a new [RecordingNoticeConfirmation] instance.
  RecordingNoticeConfirmation({required this.changedAt});

  /// Of the notice that the person read. A newer one stays `PENDING`.
  @JsonKey(name: r'changedAt', required: true, includeIfNull: false)
  final DateTime changedAt;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is RecordingNoticeConfirmation && other.changedAt == changedAt;

  @override
  int get hashCode => changedAt.hashCode;

  factory RecordingNoticeConfirmation.fromJson(Map<String, dynamic> json) =>
      _$RecordingNoticeConfirmationFromJson(json);

  Map<String, dynamic> toJson() => _$RecordingNoticeConfirmationToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
