// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'platform_settings.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlatformSettings _$PlatformSettingsFromJson(Map<String, dynamic> json) =>
    $checkedCreate('PlatformSettings', json, ($checkedConvert) {
      $checkKeys(
        json,
        requiredKeys: const ['loginEnabled', 'registrationEnabled'],
      );
      final val = PlatformSettings(
        loginEnabled: $checkedConvert('loginEnabled', (v) => v as bool),
        registrationEnabled: $checkedConvert(
          'registrationEnabled',
          (v) => v as bool,
        ),
        updatedAt: $checkedConvert(
          'updatedAt',
          (v) => v == null ? null : DateTime.parse(v as String),
        ),
      );
      return val;
    });

Map<String, dynamic> _$PlatformSettingsToJson(PlatformSettings instance) =>
    <String, dynamic>{
      'loginEnabled': instance.loginEnabled,
      'registrationEnabled': instance.registrationEnabled,
      'updatedAt': ?instance.updatedAt?.toIso8601String(),
    };
