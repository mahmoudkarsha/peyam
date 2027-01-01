// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'file_upload.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FileUpload _$FileUploadFromJson(Map<String, dynamic> json) =>
    $checkedCreate('FileUpload', json, ($checkedConvert) {
      $checkKeys(
        json,
        requiredKeys: const ['file', 'uploadUrl', 'uploadExpiresAt'],
      );
      final val = FileUpload(
        file: $checkedConvert(
          'file',
          (v) => FileObject.fromJson(v as Map<String, dynamic>),
        ),
        uploadUrl: $checkedConvert('uploadUrl', (v) => v as String),
        uploadExpiresAt: $checkedConvert(
          'uploadExpiresAt',
          (v) => DateTime.parse(v as String),
        ),
      );
      return val;
    });

Map<String, dynamic> _$FileUploadToJson(FileUpload instance) =>
    <String, dynamic>{
      'file': instance.file.toJson(),
      'uploadUrl': instance.uploadUrl,
      'uploadExpiresAt': instance.uploadExpiresAt.toIso8601String(),
    };
