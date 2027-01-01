// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Plan _$PlanFromJson(Map<String, dynamic> json) => $checkedCreate('Plan', json, (
  $checkedConvert,
) {
  $checkKeys(
    json,
    requiredKeys: const [
      'id',
      'name',
      'trialDays',
      'limits',
      'isVisible',
      'isDefault',
      'customerCount',
      'version',
    ],
  );
  final val = Plan(
    id: $checkedConvert('id', (v) => v as String),
    name: $checkedConvert('name', (v) => v as String),
    description: $checkedConvert('description', (v) => v as String?),
    price: $checkedConvert(
      'price',
      (v) => v == null ? null : Price.fromJson(v as Map<String, dynamic>),
    ),
    trialDays: $checkedConvert('trialDays', (v) => (v as num).toInt()),
    limits: $checkedConvert(
      'limits',
      (v) => PlanLimits.fromJson(v as Map<String, dynamic>),
    ),
    isVisible: $checkedConvert('isVisible', (v) => v as bool),
    isDefault: $checkedConvert('isDefault', (v) => v as bool),
    retiredAt: $checkedConvert(
      'retiredAt',
      (v) => v == null ? null : DateTime.parse(v as String),
    ),
    customerCount: $checkedConvert('customerCount', (v) => (v as num).toInt()),
    version: $checkedConvert('version', (v) => (v as num).toInt()),
  );
  return val;
});

Map<String, dynamic> _$PlanToJson(Plan instance) => <String, dynamic>{
  'id': instance.id,
  'name': instance.name,
  'description': ?instance.description,
  'price': ?instance.price?.toJson(),
  'trialDays': instance.trialDays,
  'limits': instance.limits.toJson(),
  'isVisible': instance.isVisible,
  'isDefault': instance.isDefault,
  'retiredAt': ?instance.retiredAt?.toIso8601String(),
  'customerCount': instance.customerCount,
  'version': instance.version,
};
