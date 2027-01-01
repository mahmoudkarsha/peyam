// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'mail_settings.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MailSettings _$MailSettingsFromJson(Map<String, dynamic> json) =>
    $checkedCreate('MailSettings', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['source']);
      final val = MailSettings(
        source_: $checkedConvert(
          'source',
          (v) => $enumDecode(
            _$MailSourceEnumMap,
            v,
            unknownValue: MailSource.unknownDefaultOpenApi,
          ),
        ),
        current: $checkedConvert(
          'current',
          (v) =>
              v == null ? null : MailServer.fromJson(v as Map<String, dynamic>),
        ),
        updatedAt: $checkedConvert(
          'updatedAt',
          (v) => v == null ? null : DateTime.parse(v as String),
        ),
      );
      return val;
    }, fieldKeyMap: const {'source_': 'source'});

Map<String, dynamic> _$MailSettingsToJson(MailSettings instance) =>
    <String, dynamic>{
      'source': _$MailSourceEnumMap[instance.source_]!,
      'current': ?instance.current?.toJson(),
      'updatedAt': ?instance.updatedAt?.toIso8601String(),
    };

const _$MailSourceEnumMap = {
  MailSource.CONSOLE: 'CONSOLE',
  MailSource.MAIL_CATCHER: 'MAIL_CATCHER',
  MailSource.NONE: 'NONE',
  MailSource.unknownDefaultOpenApi: 'unknown_default_open_api',
};
