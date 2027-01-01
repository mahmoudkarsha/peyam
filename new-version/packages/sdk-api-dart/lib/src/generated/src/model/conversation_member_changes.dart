//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/conversation_role.dart';
import 'package:json_annotation/json_annotation.dart';

part 'conversation_member_changes.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class ConversationMemberChanges {
  /// Returns a new [ConversationMemberChanges] instance.
  ConversationMemberChanges({required this.role});

  @JsonKey(
    name: r'role',
    required: true,
    includeIfNull: false,
    unknownEnumValue: ConversationRole.unknownDefaultOpenApi,
  )
  final ConversationRole role;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ConversationMemberChanges && other.role == role;

  @override
  int get hashCode => role.hashCode;

  factory ConversationMemberChanges.fromJson(Map<String, dynamic> json) =>
      _$ConversationMemberChangesFromJson(json);

  Map<String, dynamic> toJson() => _$ConversationMemberChangesToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
