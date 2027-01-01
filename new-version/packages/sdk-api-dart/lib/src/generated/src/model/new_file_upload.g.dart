// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'new_file_upload.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NewFileUpload _$NewFileUploadFromJson(Map<String, dynamic> json) =>
    $checkedCreate('NewFileUpload', json, ($checkedConvert) {
      $checkKeys(
        json,
        requiredKeys: const ['name', 'contentType', 'sizeBytes'],
      );
      final val = NewFileUpload(
        name: $checkedConvert('name', (v) => v as String),
        contentType: $checkedConvert('contentType', (v) => v as String),
        sizeBytes: $checkedConvert('sizeBytes', (v) => (v as num).toInt()),
      );
      return val;
    });

Map<String, dynamic> _$NewFileUploadToJson(NewFileUpload instance) =>
    <String, dynamic>{
      'name': instance.name,
      'contentType': instance.contentType,
      'sizeBytes': instance.sizeBytes,
    };
