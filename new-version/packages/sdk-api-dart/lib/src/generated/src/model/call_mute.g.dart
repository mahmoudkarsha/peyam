// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'call_mute.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CallMute _$CallMuteFromJson(Map<String, dynamic> json) =>
    $checkedCreate('CallMute', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['userId', 'source']);
      final val = CallMute(
        userId: $checkedConvert('userId', (v) => v as String),
        source_: $checkedConvert(
          'source',
          (v) => $enumDecode(
            _$CallSourceEnumMap,
            v,
            unknownValue: CallSource.unknownDefaultOpenApi,
          ),
        ),
      );
      return val;
    }, fieldKeyMap: const {'source_': 'source'});

Map<String, dynamic> _$CallMuteToJson(CallMute instance) => <String, dynamic>{
  'userId': instance.userId,
  'source': _$CallSourceEnumMap[instance.source_]!,
};

const _$CallSourceEnumMap = {
  CallSource.MICROPHONE: 'MICROPHONE',
  CallSource.CAMERA: 'CAMERA',
  CallSource.SCREEN: 'SCREEN',
  CallSource.unknownDefaultOpenApi: 'unknown_default_open_api',
};
