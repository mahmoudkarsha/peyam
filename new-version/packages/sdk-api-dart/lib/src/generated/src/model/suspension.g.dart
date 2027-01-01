// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'suspension.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Suspension _$SuspensionFromJson(Map<String, dynamic> json) => $checkedCreate(
  'Suspension',
  json,
  ($checkedConvert) {
    $checkKeys(json, requiredKeys: const ['organizationId']);
    final val = Suspension(
      organizationId: $checkedConvert('organizationId', (v) => v as String),
      suspendedAt: $checkedConvert(
        'suspendedAt',
        (v) => v == null ? null : DateTime.parse(v as String),
      ),
      suspendedReason: $checkedConvert('suspendedReason', (v) => v as String?),
    );
    return val;
  },
);

Map<String, dynamic> _$SuspensionToJson(Suspension instance) =>
    <String, dynamic>{
      'organizationId': instance.organizationId,
      'suspendedAt': ?instance.suspendedAt?.toIso8601String(),
      'suspendedReason': ?instance.suspendedReason,
    };
