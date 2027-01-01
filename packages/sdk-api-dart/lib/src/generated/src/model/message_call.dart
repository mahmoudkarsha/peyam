//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/message_call_outcome.dart';
import 'package:json_annotation/json_annotation.dart';

part 'message_call.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class MessageCall {
  /// Returns a new [MessageCall] instance.
  MessageCall({
    required this.callId,

    required this.video,

    required this.outcome,

    required this.durationSeconds,

    required this.recorded,
  });

  @JsonKey(name: r'callId', required: true, includeIfNull: false)
  final String callId;

  @JsonKey(name: r'video', required: true, includeIfNull: false)
  final bool video;

  @JsonKey(
    name: r'outcome',
    required: true,
    includeIfNull: false,
    unknownEnumValue: MessageCallOutcome.unknownDefaultOpenApi,
  )
  final MessageCallOutcome outcome;

  /// `0` when nobody answered.
  @JsonKey(name: r'durationSeconds', required: true, includeIfNull: false)
  final int durationSeconds;

  /// Says only that it was. A recording is never reached from here.
  @JsonKey(name: r'recorded', required: true, includeIfNull: false)
  final bool recorded;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is MessageCall &&
          other.callId == callId &&
          other.video == video &&
          other.outcome == outcome &&
          other.durationSeconds == durationSeconds &&
          other.recorded == recorded;

  @override
  int get hashCode =>
      callId.hashCode +
      video.hashCode +
      outcome.hashCode +
      durationSeconds.hashCode +
      recorded.hashCode;

  factory MessageCall.fromJson(Map<String, dynamic> json) =>
      _$MessageCallFromJson(json);

  Map<String, dynamic> toJson() => _$MessageCallToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
