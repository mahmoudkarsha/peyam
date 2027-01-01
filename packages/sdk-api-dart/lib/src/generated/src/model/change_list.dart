//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/message.dart';
import 'package:sdk_api/src/generated/src/model/conversation.dart';
import 'package:json_annotation/json_annotation.dart';

part 'change_list.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class ChangeList {
  /// Returns a new [ChangeList] instance.
  ChangeList({
    required this.conversations,

    required this.messages,

    required this.removedConversationIds,

    required this.nextCursor,

    required this.hasMore,
  });

  /// New and changed ones, as they are now.
  @JsonKey(name: r'conversations', required: true, includeIfNull: false)
  final List<Conversation> conversations;

  /// New, edited and deleted ones, as they are now.
  @JsonKey(name: r'messages', required: true, includeIfNull: false)
  final List<Message> messages;

  /// Deleted, or you are no longer in them.
  @JsonKey(
    name: r'removedConversationIds',
    required: true,
    includeIfNull: false,
  )
  final List<String> removedConversationIds;

  /// Always there. Keep it for the next time.
  @JsonKey(name: r'nextCursor', required: true, includeIfNull: false)
  final String nextCursor;

  /// Ask again at once with `nextCursor`.
  @JsonKey(name: r'hasMore', required: true, includeIfNull: false)
  final bool hasMore;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ChangeList &&
          other.conversations == conversations &&
          other.messages == messages &&
          other.removedConversationIds == removedConversationIds &&
          other.nextCursor == nextCursor &&
          other.hasMore == hasMore;

  @override
  int get hashCode =>
      conversations.hashCode +
      messages.hashCode +
      removedConversationIds.hashCode +
      nextCursor.hashCode +
      hasMore.hashCode;

  factory ChangeList.fromJson(Map<String, dynamic> json) =>
      _$ChangeListFromJson(json);

  Map<String, dynamic> toJson() => _$ChangeListToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
