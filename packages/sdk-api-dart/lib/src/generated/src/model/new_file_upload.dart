//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'new_file_upload.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class NewFileUpload {
  /// Returns a new [NewFileUpload] instance.
  NewFileUpload({
    required this.name,

    required this.contentType,

    required this.sizeBytes,
  });

  @JsonKey(name: r'name', required: true, includeIfNull: false)
  final String name;

  /// One of the types that `createFile` takes.
  @JsonKey(name: r'contentType', required: true, includeIfNull: false)
  final String contentType;

  /// At most `maxUploadSizeBytes` of the organization.
  // minimum: 1
  // maximum: 2147483648
  @JsonKey(name: r'sizeBytes', required: true, includeIfNull: false)
  final int sizeBytes;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is NewFileUpload &&
          other.name == name &&
          other.contentType == contentType &&
          other.sizeBytes == sizeBytes;

  @override
  int get hashCode => name.hashCode + contentType.hashCode + sizeBytes.hashCode;

  factory NewFileUpload.fromJson(Map<String, dynamic> json) =>
      _$NewFileUploadFromJson(json);

  Map<String, dynamic> toJson() => _$NewFileUploadToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
