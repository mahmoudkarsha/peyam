//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/file_object.dart';
import 'package:json_annotation/json_annotation.dart';

part 'file_upload.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class FileUpload {
  /// Returns a new [FileUpload] instance.
  FileUpload({
    required this.file,

    required this.uploadUrl,

    required this.uploadExpiresAt,
  });

  @JsonKey(name: r'file', required: true, includeIfNull: false)
  final FileObject file;

  @JsonKey(name: r'uploadUrl', required: true, includeIfNull: false)
  final String uploadUrl;

  @JsonKey(name: r'uploadExpiresAt', required: true, includeIfNull: false)
  final DateTime uploadExpiresAt;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is FileUpload &&
          other.file == file &&
          other.uploadUrl == uploadUrl &&
          other.uploadExpiresAt == uploadExpiresAt;

  @override
  int get hashCode =>
      file.hashCode + uploadUrl.hashCode + uploadExpiresAt.hashCode;

  factory FileUpload.fromJson(Map<String, dynamic> json) =>
      _$FileUploadFromJson(json);

  Map<String, dynamic> toJson() => _$FileUploadToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
