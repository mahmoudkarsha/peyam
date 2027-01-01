// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'push_device.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PushDevice _$PushDeviceFromJson(Map<String, dynamic> json) =>
    $checkedCreate('PushDevice', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['id', 'platform', 'createdAt']);
      final val = PushDevice(
        id: $checkedConvert('id', (v) => v as String),
        platform: $checkedConvert(
          'platform',
          (v) => $enumDecode(
            _$PhonePlatformEnumMap,
            v,
            unknownValue: PhonePlatform.unknownDefaultOpenApi,
          ),
        ),
        createdAt: $checkedConvert(
          'createdAt',
          (v) => DateTime.parse(v as String),
        ),
      );
      return val;
    });

Map<String, dynamic> _$PushDeviceToJson(PushDevice instance) =>
    <String, dynamic>{
      'id': instance.id,
      'platform': _$PhonePlatformEnumMap[instance.platform]!,
      'createdAt': instance.createdAt.toIso8601String(),
    };

const _$PhonePlatformEnumMap = {
  PhonePlatform.ANDROID: 'ANDROID',
  PhonePlatform.IOS: 'IOS',
  PhonePlatform.unknownDefaultOpenApi: 'unknown_default_open_api',
};
