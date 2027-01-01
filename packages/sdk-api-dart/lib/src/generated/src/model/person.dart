//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'person.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class Person {
  /// Returns a new [Person] instance.
  Person({
    required this.userId,

    required this.name,

    this.handle,

    this.pictureFileId,
  });

  @JsonKey(name: r'userId', required: true, includeIfNull: false)
  final String userId;

  /// Empty when the account was erased: the app shows its own text.
  @JsonKey(name: r'name', required: true, includeIfNull: false)
  final String name;

  @JsonKey(name: r'handle', required: false, includeIfNull: false)
  final String? handle;

  /// Load it from `getFileContent`. A new picture has a new ID, so a stored one never gets old.
  @JsonKey(name: r'pictureFileId', required: false, includeIfNull: false)
  final String? pictureFileId;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is Person &&
          other.userId == userId &&
          other.name == name &&
          other.handle == handle &&
          other.pictureFileId == pictureFileId;

  @override
  int get hashCode =>
      userId.hashCode +
      name.hashCode +
      handle.hashCode +
      pictureFileId.hashCode;

  factory Person.fromJson(Map<String, dynamic> json) => _$PersonFromJson(json);

  Map<String, dynamic> toJson() => _$PersonToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
