// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'new_mail_settings.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NewMailSettings _$NewMailSettingsFromJson(Map<String, dynamic> json) =>
    $checkedCreate('NewMailSettings', json, ($checkedConvert) {
      $checkKeys(
        json,
        requiredKeys: const ['host', 'port', 'sender', 'confirmation'],
      );
      final val = NewMailSettings(
        host: $checkedConvert('host', (v) => v as String),
        port: $checkedConvert('port', (v) => (v as num).toInt()),
        username: $checkedConvert('username', (v) => v as String?),
        password: $checkedConvert('password', (v) => v as String?),
        sender: $checkedConvert('sender', (v) => v as String),
        confirmation: $checkedConvert(
          'confirmation',
          (v) => Confirmation.fromJson(v as Map<String, dynamic>),
        ),
      );
      return val;
    });

Map<String, dynamic> _$NewMailSettingsToJson(NewMailSettings instance) =>
    <String, dynamic>{
      'host': instance.host,
      'port': instance.port,
      'username': ?instance.username,
      'password': ?instance.password,
      'sender': instance.sender,
      'confirmation': instance.confirmation.toJson(),
    };
