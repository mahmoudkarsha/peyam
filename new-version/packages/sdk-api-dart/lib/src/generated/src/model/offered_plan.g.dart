// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offered_plan.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfferedPlan _$OfferedPlanFromJson(Map<String, dynamic> json) =>
    $checkedCreate('OfferedPlan', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['id', 'name', 'limits']);
      final val = OfferedPlan(
        id: $checkedConvert('id', (v) => v as String),
        name: $checkedConvert('name', (v) => v as String),
        description: $checkedConvert('description', (v) => v as String?),
        price: $checkedConvert(
          'price',
          (v) => v == null ? null : Price.fromJson(v as Map<String, dynamic>),
        ),
        limits: $checkedConvert(
          'limits',
          (v) => PlanLimits.fromJson(v as Map<String, dynamic>),
        ),
      );
      return val;
    });

Map<String, dynamic> _$OfferedPlanToJson(OfferedPlan instance) =>
    <String, dynamic>{
      'id': instance.id,
      'name': instance.name,
      'description': ?instance.description,
      'price': ?instance.price?.toJson(),
      'limits': instance.limits.toJson(),
    };
