//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/recording_status.dart';
import 'package:sdk_api/src/generated/src/model/conversation_type.dart';
import 'package:sdk_api/src/generated/src/model/person.dart';
import 'package:json_annotation/json_annotation.dart';

part 'recording.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class Recording {
  /// Returns a new [Recording] instance.
  Recording({
    required this.id,

    required this.callId,

    required this.conversationId,

    required this.conversationType,

    this.conversationName,

    required this.video,

    required this.startedBy,

    required this.participants,

    required this.status,

    required this.startedAt,

    this.endedAt,

    this.durationSeconds,

    this.contentType,

    this.sizeBytes,

    this.expiresAt,
  });

  @JsonKey(name: r'id', required: true, includeIfNull: false)
  final String id;

  @JsonKey(name: r'callId', required: true, includeIfNull: false)
  final String callId;

  @JsonKey(name: r'conversationId', required: true, includeIfNull: false)
  final String conversationId;

  @JsonKey(
    name: r'conversationType',
    required: true,
    includeIfNull: false,
    unknownEnumValue: ConversationType.unknownDefaultOpenApi,
  )
  final ConversationType conversationType;

  /// Missing with a direct conversation: take the names of the participants.
  @JsonKey(name: r'conversationName', required: false, includeIfNull: false)
  final String? conversationName;

  @JsonKey(name: r'video', required: true, includeIfNull: false)
  final bool video;

  @JsonKey(name: r'startedBy', required: true, includeIfNull: false)
  final Person startedBy;

  /// Everybody who was in the call at any time.
  @JsonKey(name: r'participants', required: true, includeIfNull: false)
  final List<Person> participants;

  @JsonKey(
    name: r'status',
    required: true,
    includeIfNull: false,
    unknownEnumValue: RecordingStatus.unknownDefaultOpenApi,
  )
  final RecordingStatus status;

  @JsonKey(name: r'startedAt', required: true, includeIfNull: false)
  final DateTime startedAt;

  @JsonKey(name: r'endedAt', required: false, includeIfNull: false)
  final DateTime? endedAt;

  @JsonKey(name: r'durationSeconds', required: false, includeIfNull: false)
  final int? durationSeconds;

  @JsonKey(name: r'contentType', required: false, includeIfNull: false)
  final String? contentType;

  @JsonKey(name: r'sizeBytes', required: false, includeIfNull: false)
  final int? sizeBytes;

  /// When it is deleted by itself. Missing when recordings are kept for ever.
  @JsonKey(name: r'expiresAt', required: false, includeIfNull: false)
  final DateTime? expiresAt;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is Recording &&
          other.id == id &&
          other.callId == callId &&
          other.conversationId == conversationId &&
          other.conversationType == conversationType &&
          other.conversationName == conversationName &&
          other.video == video &&
          other.startedBy == startedBy &&
          other.participants == participants &&
          other.status == status &&
          other.startedAt == startedAt &&
          other.endedAt == endedAt &&
          other.durationSeconds == durationSeconds &&
          other.contentType == contentType &&
          other.sizeBytes == sizeBytes &&
          other.expiresAt == expiresAt;

  @override
  int get hashCode =>
      id.hashCode +
      callId.hashCode +
      conversationId.hashCode +
      conversationType.hashCode +
      conversationName.hashCode +
      video.hashCode +
      startedBy.hashCode +
      participants.hashCode +
      status.hashCode +
      startedAt.hashCode +
      endedAt.hashCode +
      durationSeconds.hashCode +
      contentType.hashCode +
      sizeBytes.hashCode +
      expiresAt.hashCode;

  factory Recording.fromJson(Map<String, dynamic> json) =>
      _$RecordingFromJson(json);

  Map<String, dynamic> toJson() => _$RecordingToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
