// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'subscription_usage.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SubscriptionUsage _$SubscriptionUsageFromJson(Map<String, dynamic> json) =>
    $checkedCreate('SubscriptionUsage', json, ($checkedConvert) {
      $checkKeys(
        json,
        requiredKeys: const ['members', 'storageBytes', 'storageLevel'],
      );
      final val = SubscriptionUsage(
        members: $checkedConvert('members', (v) => (v as num).toInt()),
        storageBytes: $checkedConvert(
          'storageBytes',
          (v) => (v as num).toInt(),
        ),
        storageLevel: $checkedConvert(
          'storageLevel',
          (v) => $enumDecode(
            _$StorageLevelEnumMap,
            v,
            unknownValue: StorageLevel.unknownDefaultOpenApi,
          ),
        ),
      );
      return val;
    });

Map<String, dynamic> _$SubscriptionUsageToJson(SubscriptionUsage instance) =>
    <String, dynamic>{
      'members': instance.members,
      'storageBytes': instance.storageBytes,
      'storageLevel': _$StorageLevelEnumMap[instance.storageLevel]!,
    };

const _$StorageLevelEnumMap = {
  StorageLevel.NORMAL: 'NORMAL',
  StorageLevel.NEARLY_FULL: 'NEARLY_FULL',
  StorageLevel.FULL: 'FULL',
  StorageLevel.unknownDefaultOpenApi: 'unknown_default_open_api',
};
