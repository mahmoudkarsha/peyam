//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/conversation_member.dart';
import 'package:sdk_api/src/generated/src/model/conversation_type.dart';
import 'package:json_annotation/json_annotation.dart';

part 'exported_conversation.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class ExportedConversation {
  /// Returns a new [ExportedConversation] instance.
  ExportedConversation({
    required this.id,

    required this.type,

    this.name,

    this.createdByUserId,

    required this.members,

    required this.createdAt,
  });

  @JsonKey(name: r'id', required: true, includeIfNull: false)
  final String id;

  @JsonKey(
    name: r'type',
    required: true,
    includeIfNull: false,
    unknownEnumValue: ConversationType.unknownDefaultOpenApi,
  )
  final ConversationType type;

  @JsonKey(name: r'name', required: false, includeIfNull: false)
  final String? name;

  @JsonKey(name: r'createdByUserId', required: false, includeIfNull: false)
  final String? createdByUserId;

  @JsonKey(name: r'members', required: true, includeIfNull: false)
  final List<ConversationMember> members;

  @JsonKey(name: r'createdAt', required: true, includeIfNull: false)
  final DateTime createdAt;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ExportedConversation &&
          other.id == id &&
          other.type == type &&
          other.name == name &&
          other.createdByUserId == createdByUserId &&
          other.members == members &&
          other.createdAt == createdAt;

  @override
  int get hashCode =>
      id.hashCode +
      type.hashCode +
      name.hashCode +
      createdByUserId.hashCode +
      members.hashCode +
      createdAt.hashCode;

  factory ExportedConversation.fromJson(Map<String, dynamic> json) =>
      _$ExportedConversationFromJson(json);

  Map<String, dynamic> toJson() => _$ExportedConversationToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
