// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_limit.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanLimit _$PlanLimitFromJson(Map<String, dynamic> json) =>
    $checkedCreate('PlanLimit', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['name', 'value']);
      final val = PlanLimit(
        name: $checkedConvert(
          'name',
          (v) => $enumDecode(
            _$PlanLimitNameEnumMap,
            v,
            unknownValue: PlanLimitName.unknownDefaultOpenApi,
          ),
        ),
        value: $checkedConvert('value', (v) => (v as num).toInt()),
      );
      return val;
    });

Map<String, dynamic> _$PlanLimitToJson(PlanLimit instance) => <String, dynamic>{
  'name': _$PlanLimitNameEnumMap[instance.name]!,
  'value': instance.value,
};

const _$PlanLimitNameEnumMap = {
  PlanLimitName.STORAGE_BYTES: 'STORAGE_BYTES',
  PlanLimitName.MEMBERS: 'MEMBERS',
  PlanLimitName.unknownDefaultOpenApi: 'unknown_default_open_api',
};
