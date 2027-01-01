// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offered_plan_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfferedPlanList _$OfferedPlanListFromJson(Map<String, dynamic> json) =>
    $checkedCreate('OfferedPlanList', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['items']);
      final val = OfferedPlanList(
        items: $checkedConvert(
          'items',
          (v) => (v as List<dynamic>)
              .map((e) => OfferedPlan.fromJson(e as Map<String, dynamic>))
              .toList(),
        ),
      );
      return val;
    });

Map<String, dynamic> _$OfferedPlanListToJson(OfferedPlanList instance) =>
    <String, dynamic>{'items': instance.items.map((e) => e.toJson()).toList()};
