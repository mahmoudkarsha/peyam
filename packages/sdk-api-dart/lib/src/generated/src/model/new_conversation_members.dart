//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'new_conversation_members.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class NewConversationMembers {
  /// Returns a new [NewConversationMembers] instance.
  NewConversationMembers({required this.userIds});

  @JsonKey(name: r'userIds', required: true, includeIfNull: false)
  final Set<String> userIds;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is NewConversationMembers && other.userIds == userIds;

  @override
  int get hashCode => userIds.hashCode;

  factory NewConversationMembers.fromJson(Map<String, dynamic> json) =>
      _$NewConversationMembersFromJson(json);

  Map<String, dynamic> toJson() => _$NewConversationMembersToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
