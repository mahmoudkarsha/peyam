//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/conversation_type.dart';
import 'package:sdk_api/src/generated/src/model/person.dart';
import 'package:json_annotation/json_annotation.dart';

part 'past_call_conversation.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class PastCallConversation {
  /// Returns a new [PastCallConversation] instance.
  PastCallConversation({
    required this.id,

    required this.type,

    this.name,

    this.otherMember,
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

  /// Missing with a direct conversation.
  @JsonKey(name: r'name', required: false, includeIfNull: false)
  final String? name;

  @JsonKey(name: r'otherMember', required: false, includeIfNull: false)
  final Person? otherMember;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is PastCallConversation &&
          other.id == id &&
          other.type == type &&
          other.name == name &&
          other.otherMember == otherMember;

  @override
  int get hashCode =>
      id.hashCode + type.hashCode + name.hashCode + otherMember.hashCode;

  factory PastCallConversation.fromJson(Map<String, dynamic> json) =>
      _$PastCallConversationFromJson(json);

  Map<String, dynamic> toJson() => _$PastCallConversationToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
