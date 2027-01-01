// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'file_object.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FileObject _$FileObjectFromJson(Map<String, dynamic> json) =>
    $checkedCreate('FileObject', json, ($checkedConvert) {
      $checkKeys(
        json,
        requiredKeys: const [
          'id',
          'name',
          'contentType',
          'sizeBytes',
          'purpose',
          'status',
          'createdAt',
        ],
      );
      final val = FileObject(
        id: $checkedConvert('id', (v) => v as String),
        name: $checkedConvert('name', (v) => v as String),
        contentType: $checkedConvert('contentType', (v) => v as String),
        sizeBytes: $checkedConvert('sizeBytes', (v) => (v as num).toInt()),
        purpose: $checkedConvert(
          'purpose',
          (v) => $enumDecode(
            _$FilePurposeEnumMap,
            v,
            unknownValue: FilePurpose.unknownDefaultOpenApi,
          ),
        ),
        status: $checkedConvert(
          'status',
          (v) => $enumDecode(
            _$FileStatusEnumMap,
            v,
            unknownValue: FileStatus.unknownDefaultOpenApi,
          ),
        ),
        rejectReason: $checkedConvert(
          'rejectReason',
          (v) => $enumDecodeNullable(
            _$FileRejectReasonEnumMap,
            v,
            unknownValue: FileRejectReason.unknownDefaultOpenApi,
          ),
        ),
        createdAt: $checkedConvert(
          'createdAt',
          (v) => DateTime.parse(v as String),
        ),
      );
      return val;
    });

Map<String, dynamic> _$FileObjectToJson(FileObject instance) =>
    <String, dynamic>{
      'id': instance.id,
      'name': instance.name,
      'contentType': instance.contentType,
      'sizeBytes': instance.sizeBytes,
      'purpose': _$FilePurposeEnumMap[instance.purpose]!,
      'status': _$FileStatusEnumMap[instance.status]!,
      'rejectReason': ?_$FileRejectReasonEnumMap[instance.rejectReason],
      'createdAt': instance.createdAt.toIso8601String(),
    };

const _$FilePurposeEnumMap = {
  FilePurpose.MESSAGE: 'MESSAGE',
  FilePurpose.MEMBER_PICTURE: 'MEMBER_PICTURE',
  FilePurpose.CONVERSATION_PICTURE: 'CONVERSATION_PICTURE',
  FilePurpose.unknownDefaultOpenApi: 'unknown_default_open_api',
};

const _$FileStatusEnumMap = {
  FileStatus.PENDING: 'PENDING',
  FileStatus.READY: 'READY',
  FileStatus.REJECTED: 'REJECTED',
  FileStatus.unknownDefaultOpenApi: 'unknown_default_open_api',
};

const _$FileRejectReasonEnumMap = {
  FileRejectReason.MISSING: 'MISSING',
  FileRejectReason.WRONG_TYPE: 'WRONG_TYPE',
  FileRejectReason.UNREADABLE: 'UNREADABLE',
  FileRejectReason.VIRUS: 'VIRUS',
  FileRejectReason.unknownDefaultOpenApi: 'unknown_default_open_api',
};
