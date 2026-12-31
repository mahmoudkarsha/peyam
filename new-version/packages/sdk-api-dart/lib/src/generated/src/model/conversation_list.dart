//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/conversation.dart';
import 'package:json_annotation/json_annotation.dart';

part 'conversation_list.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class ConversationList {
  /// Returns a new [ConversationList] instance.
  ConversationList({
    required this.items,

    this.nextCursor,

    required this.changesCursor,
  });

  @JsonKey(name: r'items', required: true, includeIfNull: false)
  final List<Conversation> items;

  /// Missing on the last page.
  @JsonKey(name: r'nextCursor', required: false, includeIfNull: false)
  final String? nextCursor;

  /// Keep the one of the first page, and give it to `listChanges` after being offline.
  @JsonKey(name: r'changesCursor', required: true, includeIfNull: false)
  final String changesCursor;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ConversationList &&
          other.items == items &&
          other.nextCursor == nextCursor &&
          other.changesCursor == changesCursor;

  @override
  int get hashCode =>
      items.hashCode + nextCursor.hashCode + changesCursor.hashCode;

  factory ConversationList.fromJson(Map<String, dynamic> json) =>
      _$ConversationListFromJson(json);

  Map<String, dynamic> toJson() => _$ConversationListToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
