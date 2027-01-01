// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'platform_audit_log_entry_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlatformAuditLogEntryList _$PlatformAuditLogEntryListFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('PlatformAuditLogEntryList', json, ($checkedConvert) {
  $checkKeys(json, requiredKeys: const ['items']);
  final val = PlatformAuditLogEntryList(
    items: $checkedConvert(
      'items',
      (v) => (v as List<dynamic>)
          .map((e) => PlatformAuditLogEntry.fromJson(e as Map<String, dynamic>))
          .toList(),
    ),
    nextCursor: $checkedConvert('nextCursor', (v) => v as String?),
  );
  return val;
});

Map<String, dynamic> _$PlatformAuditLogEntryListToJson(
  PlatformAuditLogEntryList instance,
) => <String, dynamic>{
  'items': instance.items.map((e) => e.toJson()).toList(),
  'nextCursor': ?instance.nextCursor,
};
