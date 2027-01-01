// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'platform_limit.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlatformLimit _$PlatformLimitFromJson(Map<String, dynamic> json) =>
    $checkedCreate('PlatformLimit', json, ($checkedConvert) {
      $checkKeys(
        json,
        requiredKeys: const [
          'value',
          'defaultValue',
          'minimum',
          'maximum',
          'changed',
        ],
      );
      final val = PlatformLimit(
        value: $checkedConvert('value', (v) => (v as num).toInt()),
        defaultValue: $checkedConvert(
          'defaultValue',
          (v) => (v as num).toInt(),
        ),
        minimum: $checkedConvert('minimum', (v) => (v as num).toInt()),
        maximum: $checkedConvert('maximum', (v) => (v as num).toInt()),
        changed: $checkedConvert('changed', (v) => v as bool),
      );
      return val;
    });

Map<String, dynamic> _$PlatformLimitToJson(PlatformLimit instance) =>
    <String, dynamic>{
      'value': instance.value,
      'defaultValue': instance.defaultValue,
      'minimum': instance.minimum,
      'maximum': instance.maximum,
      'changed': instance.changed,
    };
