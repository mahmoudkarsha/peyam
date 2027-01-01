// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'platform_audit_log_entry.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlatformAuditLogEntry _$PlatformAuditLogEntryFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('PlatformAuditLogEntry', json, ($checkedConvert) {
  $checkKeys(
    json,
    requiredKeys: const ['id', 'actorType', 'action', 'createdAt'],
  );
  final val = PlatformAuditLogEntry(
    id: $checkedConvert('id', (v) => v as String),
    organizationId: $checkedConvert('organizationId', (v) => v as String?),
    actorType: $checkedConvert(
      'actorType',
      (v) => $enumDecode(
        _$PlatformAuditLogEntryActorTypeEnumEnumMap,
        v,
        unknownValue: PlatformAuditLogEntryActorTypeEnum.unknownDefaultOpenApi,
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
          (v as Map<String, dynamic>?)?.map((k, e) => MapEntry(k, e as Object)),
    ),
    ip: $checkedConvert('ip', (v) => v as String?),
    createdAt: $checkedConvert('createdAt', (v) => DateTime.parse(v as String)),
  );
  return val;
});

Map<String, dynamic> _$PlatformAuditLogEntryToJson(
  PlatformAuditLogEntry instance,
) => <String, dynamic>{
  'id': instance.id,
  'organizationId': ?instance.organizationId,
  'actorType': _$PlatformAuditLogEntryActorTypeEnumEnumMap[instance.actorType]!,
  'actorId': ?instance.actorId,
  'actorEmail': ?instance.actorEmail,
  'action': instance.action,
  'targetType': ?instance.targetType,
  'targetId': ?instance.targetId,
  'metadata': ?instance.metadata,
  'ip': ?instance.ip,
  'createdAt': instance.createdAt.toIso8601String(),
};

const _$PlatformAuditLogEntryActorTypeEnumEnumMap = {
  PlatformAuditLogEntryActorTypeEnum.USER: 'USER',
  PlatformAuditLogEntryActorTypeEnum.SYSTEM: 'SYSTEM',
  PlatformAuditLogEntryActorTypeEnum.unknownDefaultOpenApi:
      'unknown_default_open_api',
};
