//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/new_conversation_type.dart';
import 'package:json_annotation/json_annotation.dart';

part 'new_conversation.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class NewConversation {
  /// Returns a new [NewConversation] instance.
  NewConversation({
    required this.type,

    required this.name,

    required this.memberUserIds,

    this.pictureFileId,
  });

  @JsonKey(
    name: r'type',
    required: true,
    includeIfNull: false,
    unknownEnumValue: NewConversationType.unknownDefaultOpenApi,
  )
  final NewConversationType type;

  @JsonKey(name: r'name', required: true, includeIfNull: false)
  final String name;

  /// Without yourself: you are its first admin. Who isn't in the organization is left out.
  @JsonKey(name: r'memberUserIds', required: true, includeIfNull: false)
  final Set<String> memberUserIds;

  @JsonKey(name: r'pictureFileId', required: false, includeIfNull: false)
  final String? pictureFileId;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is NewConversation &&
          other.type == type &&
          other.name == name &&
          other.memberUserIds == memberUserIds &&
          other.pictureFileId == pictureFileId;

  @override
  int get hashCode =>
      type.hashCode +
      name.hashCode +
      memberUserIds.hashCode +
      pictureFileId.hashCode;

  factory NewConversation.fromJson(Map<String, dynamic> json) =>
      _$NewConversationFromJson(json);

  Map<String, dynamic> toJson() => _$NewConversationToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
