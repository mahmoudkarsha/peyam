// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'presence.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Presence _$PresenceFromJson(Map<String, dynamic> json) =>
    $checkedCreate('Presence', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['userId', 'online']);
      final val = Presence(
        userId: $checkedConvert('userId', (v) => v as String),
        online: $checkedConvert('online', (v) => v as bool),
        lastSeenAt: $checkedConvert(
          'lastSeenAt',
          (v) => v == null ? null : DateTime.parse(v as String),
        ),
      );
      return val;
    });

Map<String, dynamic> _$PresenceToJson(Presence instance) => <String, dynamic>{
  'userId': instance.userId,
  'online': instance.online,
  'lastSeenAt': ?instance.lastSeenAt?.toIso8601String(),
};
