//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'message_changes.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class MessageChanges {
  /// Returns a new [MessageChanges] instance.
  MessageChanges({required this.text});

  @JsonKey(name: r'text', required: true, includeIfNull: false)
  final String text;

  @override
  bool operator ==(Object other) =>
      identical(this, other) || other is MessageChanges && other.text == text;

  @override
  int get hashCode => text.hashCode;

  factory MessageChanges.fromJson(Map<String, dynamic> json) =>
      _$MessageChangesFromJson(json);

  Map<String, dynamic> toJson() => _$MessageChangesToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
