//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'message_file.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class MessageFile {
  /// Returns a new [MessageFile] instance.
  MessageFile({
    required this.id,

    required this.name,

    required this.contentType,

    required this.sizeBytes,
  });

  @JsonKey(name: r'id', required: true, includeIfNull: false)
  final String id;

  @JsonKey(name: r'name', required: true, includeIfNull: false)
  final String name;

  @JsonKey(name: r'contentType', required: true, includeIfNull: false)
  final String contentType;

  @JsonKey(name: r'sizeBytes', required: true, includeIfNull: false)
  final int sizeBytes;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is MessageFile &&
          other.id == id &&
          other.name == name &&
          other.contentType == contentType &&
          other.sizeBytes == sizeBytes;

  @override
  int get hashCode =>
      id.hashCode + name.hashCode + contentType.hashCode + sizeBytes.hashCode;

  factory MessageFile.fromJson(Map<String, dynamic> json) =>
      _$MessageFileFromJson(json);

  Map<String, dynamic> toJson() => _$MessageFileToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
