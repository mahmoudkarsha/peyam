//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'conversation_changes.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class ConversationChanges {
  /// Returns a new [ConversationChanges] instance.
  ConversationChanges({this.name, this.pictureFileId});

  @JsonKey(name: r'name', required: false, includeIfNull: false)
  final String? name;

  /// A `READY` file of your own with the purpose `CONVERSATION_PICTURE`. `null` removes the picture.
  @JsonKey(name: r'pictureFileId', required: false, includeIfNull: false)
  final String? pictureFileId;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ConversationChanges &&
          other.name == name &&
          other.pictureFileId == pictureFileId;

  @override
  int get hashCode =>
      name.hashCode + (pictureFileId == null ? 0 : pictureFileId.hashCode);

  factory ConversationChanges.fromJson(Map<String, dynamic> json) =>
      _$ConversationChangesFromJson(json);

  Map<String, dynamic> toJson() => _$ConversationChangesToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
