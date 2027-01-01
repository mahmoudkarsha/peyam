// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'session.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Session _$SessionFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('Session', json, ($checkedConvert) {
  $checkKeys(
    json,
    requiredKeys: const ['id', 'current', 'createdAt', 'updatedAt'],
  );
  final val = Session(
    id: $checkedConvert('id', (v) => v as String),
    current: $checkedConvert('current', (v) => v as bool),
    userAgent: $checkedConvert('userAgent', (v) => v as String?),
    ipAddress: $checkedConvert('ipAddress', (v) => v as String?),
    createdAt: $checkedConvert('createdAt', (v) => DateTime.parse(v as String)),
    updatedAt: $checkedConvert('updatedAt', (v) => DateTime.parse(v as String)),
  );
  return val;
});

Map<String, dynamic> _$SessionToJson(Session instance) => <String, dynamic>{
  'id': instance.id,
  'current': instance.current,
  'userAgent': ?instance.userAgent,
  'ipAddress': ?instance.ipAddress,
  'createdAt': instance.createdAt.toIso8601String(),
  'updatedAt': instance.updatedAt.toIso8601String(),
};
