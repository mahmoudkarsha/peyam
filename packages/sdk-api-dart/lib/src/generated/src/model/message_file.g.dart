// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'message_file.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MessageFile _$MessageFileFromJson(Map<String, dynamic> json) =>
    $checkedCreate('MessageFile', json, ($checkedConvert) {
      $checkKeys(
        json,
        requiredKeys: const ['id', 'name', 'contentType', 'sizeBytes'],
      );
      final val = MessageFile(
        id: $checkedConvert('id', (v) => v as String),
        name: $checkedConvert('name', (v) => v as String),
        contentType: $checkedConvert('contentType', (v) => v as String),
        sizeBytes: $checkedConvert('sizeBytes', (v) => (v as num).toInt()),
      );
      return val;
    });

Map<String, dynamic> _$MessageFileToJson(MessageFile instance) =>
    <String, dynamic>{
      'id': instance.id,
      'name': instance.name,
      'contentType': instance.contentType,
      'sizeBytes': instance.sizeBytes,
    };
