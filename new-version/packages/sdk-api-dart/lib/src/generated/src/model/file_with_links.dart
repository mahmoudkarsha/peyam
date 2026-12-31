//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/file_reject_reason.dart';
import 'package:sdk_api/src/generated/src/model/file_status.dart';
import 'package:sdk_api/src/generated/src/model/file_purpose.dart';
import 'package:json_annotation/json_annotation.dart';

part 'file_with_links.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class FileWithLinks {
  /// Returns a new [FileWithLinks] instance.
  FileWithLinks({
    required this.id,

    required this.name,

    required this.contentType,

    required this.sizeBytes,

    required this.purpose,

    required this.status,

    this.rejectReason,

    required this.createdAt,

    this.downloadUrl,

    this.viewUrl,

    this.urlExpiresAt,
  });

  @JsonKey(name: r'id', required: true, includeIfNull: false)
  final String id;

  @JsonKey(name: r'name', required: true, includeIfNull: false)
  final String name;

  /// Read from the content once the file is checked.
  @JsonKey(name: r'contentType', required: true, includeIfNull: false)
  final String contentType;

  @JsonKey(name: r'sizeBytes', required: true, includeIfNull: false)
  final int sizeBytes;

  @JsonKey(
    name: r'purpose',
    required: true,
    includeIfNull: false,
    unknownEnumValue: FilePurpose.unknownDefaultOpenApi,
  )
  final FilePurpose purpose;

  @JsonKey(
    name: r'status',
    required: true,
    includeIfNull: false,
    unknownEnumValue: FileStatus.unknownDefaultOpenApi,
  )
  final FileStatus status;

  @JsonKey(
    name: r'rejectReason',
    required: false,
    includeIfNull: false,
    unknownEnumValue: FileRejectReason.unknownDefaultOpenApi,
  )
  final FileRejectReason? rejectReason;

  @JsonKey(name: r'createdAt', required: true, includeIfNull: false)
  final DateTime createdAt;

  /// Saves the file. Only when it is `READY`.
  @JsonKey(name: r'downloadUrl', required: false, includeIfNull: false)
  final String? downloadUrl;

  /// Opens it in the browser, with ranges. Only for pictures, PDF, MP4 and MP3 that are `READY`. A player takes `getFileContent`, which plays every video and sound.
  @JsonKey(name: r'viewUrl', required: false, includeIfNull: false)
  final String? viewUrl;

  /// Of both links.
  @JsonKey(name: r'urlExpiresAt', required: false, includeIfNull: false)
  final DateTime? urlExpiresAt;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is FileWithLinks &&
          other.id == id &&
          other.name == name &&
          other.contentType == contentType &&
          other.sizeBytes == sizeBytes &&
          other.purpose == purpose &&
          other.status == status &&
          other.rejectReason == rejectReason &&
          other.createdAt == createdAt &&
          other.downloadUrl == downloadUrl &&
          other.viewUrl == viewUrl &&
          other.urlExpiresAt == urlExpiresAt;

  @override
  int get hashCode =>
      id.hashCode +
      name.hashCode +
      contentType.hashCode +
      sizeBytes.hashCode +
      purpose.hashCode +
      status.hashCode +
      rejectReason.hashCode +
      createdAt.hashCode +
      downloadUrl.hashCode +
      viewUrl.hashCode +
      urlExpiresAt.hashCode;

  factory FileWithLinks.fromJson(Map<String, dynamic> json) =>
      _$FileWithLinksFromJson(json);

  Map<String, dynamic> toJson() => _$FileWithLinksToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
