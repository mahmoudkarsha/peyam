// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanList _$PlanListFromJson(Map<String, dynamic> json) =>
    $checkedCreate('PlanList', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['items']);
      final val = PlanList(
        items: $checkedConvert(
          'items',
          (v) => (v as List<dynamic>)
              .map((e) => Plan.fromJson(e as Map<String, dynamic>))
              .toList(),
        ),
      );
      return val;
    });

Map<String, dynamic> _$PlanListToJson(PlanList instance) => <String, dynamic>{
  'items': instance.items.map((e) => e.toJson()).toList(),
};
