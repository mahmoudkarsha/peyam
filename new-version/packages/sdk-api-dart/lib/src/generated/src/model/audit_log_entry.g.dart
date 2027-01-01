// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'audit_log_entry.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AuditLogEntry _$AuditLogEntryFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('AuditLogEntry', json, ($checkedConvert) {
  $checkKeys(
    json,
    requiredKeys: const ['id', 'actorType', 'action', 'metadata', 'createdAt'],
  );
  final val = AuditLogEntry(
    id: $checkedConvert('id', (v) => v as String),
    actorType: $checkedConvert(
      'actorType',
      (v) => $enumDecode(
        _$AuditLogEntryActorTypeEnumEnumMap,
        v,
        unknownValue: AuditLogEntryActorTypeEnum.unknownDefaultOpenApi,
      ),
    ),
    actorId: $checkedConvert('actorId', (v) => v as String?),
    actorEmail: $checkedConvert('actorEmail', (v) => v as String?),
    action: $checkedConvert('action', (v) => v as String),
    targetType: $checkedConvert('targetType', (v) => v as String?),
    targetId: $checkedConvert('targetId', (v) => v as String?),
    metadata: $checkedConvert(
      'metadata',
      (v) =>
          (v as Map<String, dynamic>).map((k, e) => MapEntry(k, e as Object)),
    ),
    ip: $checkedConvert('ip', (v) => v as String?),
    createdAt: $checkedConvert('createdAt', (v) => DateTime.parse(v as String)),
  );
  return val;
});

Map<String, dynamic> _$AuditLogEntryToJson(AuditLogEntry instance) =>
    <String, dynamic>{
      'id': instance.id,
      'actorType': _$AuditLogEntryActorTypeEnumEnumMap[instance.actorType]!,
      'actorId': ?instance.actorId,
      'actorEmail': ?instance.actorEmail,
      'action': instance.action,
      'targetType': ?instance.targetType,
      'targetId': ?instance.targetId,
      'metadata': instance.metadata,
      'ip': ?instance.ip,
      'createdAt': instance.createdAt.toIso8601String(),
    };

const _$AuditLogEntryActorTypeEnumEnumMap = {
  AuditLogEntryActorTypeEnum.USER: 'USER',
  AuditLogEntryActorTypeEnum.SYSTEM: 'SYSTEM',
  AuditLogEntryActorTypeEnum.PLATFORM: 'PLATFORM',
  AuditLogEntryActorTypeEnum.unknownDefaultOpenApi: 'unknown_default_open_api',
};
