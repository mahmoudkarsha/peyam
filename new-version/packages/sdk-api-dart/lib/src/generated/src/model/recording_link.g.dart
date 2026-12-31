// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'recording_link.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RecordingLink _$RecordingLinkFromJson(Map<String, dynamic> json) =>
    $checkedCreate('RecordingLink', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['url', 'expiresAt']);
      final val = RecordingLink(
        url: $checkedConvert('url', (v) => v as String),
        expiresAt: $checkedConvert(
          'expiresAt',
          (v) => DateTime.parse(v as String),
        ),
      );
      return val;
    });

Map<String, dynamic> _$RecordingLinkToJson(RecordingLink instance) =>
    <String, dynamic>{
      'url': instance.url,
      'expiresAt': instance.expiresAt.toIso8601String(),
    };
