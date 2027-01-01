// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'new_plan.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NewPlan _$NewPlanFromJson(Map<String, dynamic> json) =>
    $checkedCreate('NewPlan', json, ($checkedConvert) {
      $checkKeys(
        json,
        requiredKeys: const ['name', 'trialDays', 'limits', 'isVisible'],
      );
      final val = NewPlan(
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
      );
      return val;
    });

Map<String, dynamic> _$NewPlanToJson(NewPlan instance) => <String, dynamic>{
  'name': instance.name,
  'description': ?instance.description,
  'price': ?instance.price?.toJson(),
  'trialDays': instance.trialDays,
  'limits': instance.limits.toJson(),
  'isVisible': instance.isVisible,
};
