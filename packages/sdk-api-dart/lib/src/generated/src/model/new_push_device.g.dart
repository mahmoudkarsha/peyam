// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'new_push_device.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NewPushDevice _$NewPushDeviceFromJson(Map<String, dynamic> json) =>
    $checkedCreate('NewPushDevice', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['token', 'platform']);
      final val = NewPushDevice(
        token: $checkedConvert('token', (v) => v as String),
        platform: $checkedConvert(
          'platform',
          (v) => $enumDecode(
            _$PhonePlatformEnumMap,
            v,
            unknownValue: PhonePlatform.unknownDefaultOpenApi,
          ),
        ),
      );
      return val;
    });

Map<String, dynamic> _$NewPushDeviceToJson(NewPushDevice instance) =>
    <String, dynamic>{
      'token': instance.token,
      'platform': _$PhonePlatformEnumMap[instance.platform]!,
    };

const _$PhonePlatformEnumMap = {
  PhonePlatform.ANDROID: 'ANDROID',
  PhonePlatform.IOS: 'IOS',
  PhonePlatform.unknownDefaultOpenApi: 'unknown_default_open_api',
};
