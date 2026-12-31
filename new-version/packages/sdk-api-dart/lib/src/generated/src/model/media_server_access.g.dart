// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'media_server_access.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MediaServerAccess _$MediaServerAccessFromJson(Map<String, dynamic> json) =>
    $checkedCreate('MediaServerAccess', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['url', 'token', 'expiresAt']);
      final val = MediaServerAccess(
        url: $checkedConvert('url', (v) => v as String),
        token: $checkedConvert('token', (v) => v as String),
        expiresAt: $checkedConvert(
          'expiresAt',
          (v) => DateTime.parse(v as String),
        ),
      );
      return val;
    });

Map<String, dynamic> _$MediaServerAccessToJson(MediaServerAccess instance) =>
    <String, dynamic>{
      'url': instance.url,
      'token': instance.token,
      'expiresAt': instance.expiresAt.toIso8601String(),
    };
