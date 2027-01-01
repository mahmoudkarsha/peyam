//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/conversation_member.dart';
import 'package:json_annotation/json_annotation.dart';

part 'conversation_member_list.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class ConversationMemberList {
  /// Returns a new [ConversationMemberList] instance.
  ConversationMemberList({required this.items, this.nextCursor});

  @JsonKey(name: r'items', required: true, includeIfNull: false)
  final List<ConversationMember> items;

  /// Missing on the last page.
  @JsonKey(name: r'nextCursor', required: false, includeIfNull: false)
  final String? nextCursor;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ConversationMemberList &&
          other.items == items &&
          other.nextCursor == nextCursor;

  @override
  int get hashCode => items.hashCode + nextCursor.hashCode;

  factory ConversationMemberList.fromJson(Map<String, dynamic> json) =>
      _$ConversationMemberListFromJson(json);

  Map<String, dynamic> toJson() => _$ConversationMemberListToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
