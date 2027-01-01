// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_ref.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanRef _$PlanRefFromJson(Map<String, dynamic> json) =>
    $checkedCreate('PlanRef', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['id', 'name']);
      final val = PlanRef(
        id: $checkedConvert('id', (v) => v as String),
        name: $checkedConvert('name', (v) => v as String),
      );
      return val;
    });

Map<String, dynamic> _$PlanRefToJson(PlanRef instance) => <String, dynamic>{
  'id': instance.id,
  'name': instance.name,
};
