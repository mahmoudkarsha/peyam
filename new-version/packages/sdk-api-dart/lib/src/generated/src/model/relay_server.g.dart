// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'relay_server.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RelayServer _$RelayServerFromJson(Map<String, dynamic> json) =>
    $checkedCreate('RelayServer', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['urls']);
      final val = RelayServer(
        urls: $checkedConvert(
          'urls',
          (v) => (v as List<dynamic>).map((e) => e as String).toList(),
        ),
        username: $checkedConvert('username', (v) => v as String?),
        credential: $checkedConvert('credential', (v) => v as String?),
      );
      return val;
    });

Map<String, dynamic> _$RelayServerToJson(RelayServer instance) =>
    <String, dynamic>{
      'urls': instance.urls,
      'username': ?instance.username,
      'credential': ?instance.credential,
    };
