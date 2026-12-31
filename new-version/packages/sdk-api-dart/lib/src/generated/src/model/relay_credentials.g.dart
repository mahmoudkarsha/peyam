// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'relay_credentials.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RelayCredentials _$RelayCredentialsFromJson(Map<String, dynamic> json) =>
    $checkedCreate('RelayCredentials', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['iceServers', 'expiresAt']);
      final val = RelayCredentials(
        iceServers: $checkedConvert(
          'iceServers',
          (v) => (v as List<dynamic>)
              .map((e) => RelayServer.fromJson(e as Map<String, dynamic>))
              .toList(),
        ),
        expiresAt: $checkedConvert(
          'expiresAt',
          (v) => DateTime.parse(v as String),
        ),
      );
      return val;
    });

Map<String, dynamic> _$RelayCredentialsToJson(RelayCredentials instance) =>
    <String, dynamic>{
      'iceServers': instance.iceServers.map((e) => e.toJson()).toList(),
      'expiresAt': instance.expiresAt.toIso8601String(),
    };
