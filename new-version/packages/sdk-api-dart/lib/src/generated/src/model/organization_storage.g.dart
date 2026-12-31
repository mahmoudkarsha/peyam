// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'organization_storage.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OrganizationStorage _$OrganizationStorageFromJson(Map<String, dynamic> json) =>
    $checkedCreate('OrganizationStorage', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['usedBytes', 'level']);
      final val = OrganizationStorage(
        usedBytes: $checkedConvert('usedBytes', (v) => (v as num).toInt()),
        limitBytes: $checkedConvert('limitBytes', (v) => (v as num?)?.toInt()),
        level: $checkedConvert(
          'level',
          (v) => $enumDecode(
            _$StorageLevelEnumMap,
            v,
            unknownValue: StorageLevel.unknownDefaultOpenApi,
          ),
        ),
      );
      return val;
    });

Map<String, dynamic> _$OrganizationStorageToJson(
  OrganizationStorage instance,
) => <String, dynamic>{
  'usedBytes': instance.usedBytes,
  'limitBytes': ?instance.limitBytes,
  'level': _$StorageLevelEnumMap[instance.level]!,
};

const _$StorageLevelEnumMap = {
  StorageLevel.NORMAL: 'NORMAL',
  StorageLevel.NEARLY_FULL: 'NEARLY_FULL',
  StorageLevel.FULL: 'FULL',
  StorageLevel.unknownDefaultOpenApi: 'unknown_default_open_api',
};
