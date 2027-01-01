// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_changes.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanChanges _$PlanChangesFromJson(Map<String, dynamic> json) =>
    $checkedCreate('PlanChanges', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['version']);
      final val = PlanChanges(
        version: $checkedConvert('version', (v) => (v as num).toInt()),
        name: $checkedConvert('name', (v) => v as String?),
        description: $checkedConvert('description', (v) => v as String?),
        price: $checkedConvert(
          'price',
          (v) => v == null ? null : Price.fromJson(v as Map<String, dynamic>),
        ),
        trialDays: $checkedConvert('trialDays', (v) => (v as num?)?.toInt()),
        limits: $checkedConvert(
          'limits',
          (v) =>
              v == null ? null : PlanLimits.fromJson(v as Map<String, dynamic>),
        ),
        isVisible: $checkedConvert('isVisible', (v) => v as bool?),
        isDefault: $checkedConvert('isDefault', (v) => v as bool?),
      );
      return val;
    });

Map<String, dynamic> _$PlanChangesToJson(PlanChanges instance) =>
    <String, dynamic>{
      'version': instance.version,
      'name': ?instance.name,
      'description': ?instance.description,
      'price': ?instance.price?.toJson(),
      'trialDays': ?instance.trialDays,
      'limits': ?instance.limits?.toJson(),
      'isVisible': ?instance.isVisible,
      'isDefault': ?instance.isDefault,
    };
