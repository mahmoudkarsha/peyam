// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'reason.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Reason _$ReasonFromJson(Map<String, dynamic> json) =>
    $checkedCreate('Reason', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['reason']);
      final val = Reason(reason: $checkedConvert('reason', (v) => v as String));
      return val;
    });

Map<String, dynamic> _$ReasonToJson(Reason instance) => <String, dynamic>{
  'reason': instance.reason,
};
