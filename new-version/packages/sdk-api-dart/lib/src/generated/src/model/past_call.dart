//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/message_call.dart';
import 'package:sdk_api/src/generated/src/model/person.dart';
import 'package:sdk_api/src/generated/src/model/past_call_conversation.dart';
import 'package:json_annotation/json_annotation.dart';

part 'past_call.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class PastCall {
  /// Returns a new [PastCall] instance.
  PastCall({
    required this.id,

    required this.endedAt,

    required this.startedBy,

    required this.call,

    required this.conversation,
  });

  /// The ID of its message.
  @JsonKey(name: r'id', required: true, includeIfNull: false)
  final String id;

  @JsonKey(name: r'endedAt', required: true, includeIfNull: false)
  final DateTime endedAt;

  @JsonKey(name: r'startedBy', required: true, includeIfNull: false)
  final Person startedBy;

  @JsonKey(name: r'call', required: true, includeIfNull: false)
  final MessageCall call;

  @JsonKey(name: r'conversation', required: true, includeIfNull: false)
  final PastCallConversation conversation;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is PastCall &&
          other.id == id &&
          other.endedAt == endedAt &&
          other.startedBy == startedBy &&
          other.call == call &&
          other.conversation == conversation;

  @override
  int get hashCode =>
      id.hashCode +
      endedAt.hashCode +
      startedBy.hashCode +
      call.hashCode +
      conversation.hashCode;

  factory PastCall.fromJson(Map<String, dynamic> json) =>
      _$PastCallFromJson(json);

  Map<String, dynamic> toJson() => _$PastCallToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
