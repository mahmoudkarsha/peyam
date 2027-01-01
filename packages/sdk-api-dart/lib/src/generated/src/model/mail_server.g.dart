// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'mail_server.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MailServer _$MailServerFromJson(Map<String, dynamic> json) =>
    $checkedCreate('MailServer', json, ($checkedConvert) {
      $checkKeys(
        json,
        requiredKeys: const ['host', 'port', 'sender', 'passwordSet'],
      );
      final val = MailServer(
        host: $checkedConvert('host', (v) => v as String),
        port: $checkedConvert('port', (v) => (v as num).toInt()),
        username: $checkedConvert('username', (v) => v as String?),
        sender: $checkedConvert('sender', (v) => v as String),
        passwordSet: $checkedConvert('passwordSet', (v) => v as bool),
      );
      return val;
    });

Map<String, dynamic> _$MailServerToJson(MailServer instance) =>
    <String, dynamic>{
      'host': instance.host,
      'port': instance.port,
      'username': ?instance.username,
      'sender': instance.sender,
      'passwordSet': instance.passwordSet,
    };
