// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'push_settings.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PushSettings _$PushSettingsFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('PushSettings', json, ($checkedConvert) {
  $checkKeys(json, requiredKeys: const ['webPushEnabled', 'phonePushEnabled']);
  final val = PushSettings(
    webPushEnabled: $checkedConvert('webPushEnabled', (v) => v as bool),
    webPushPublicKey: $checkedConvert('webPushPublicKey', (v) => v as String?),
    phonePushEnabled: $checkedConvert('phonePushEnabled', (v) => v as bool),
  );
  return val;
});

Map<String, dynamic> _$PushSettingsToJson(PushSettings instance) =>
    <String, dynamic>{
      'webPushEnabled': instance.webPushEnabled,
      'webPushPublicKey': ?instance.webPushPublicKey,
      'phonePushEnabled': instance.phonePushEnabled,
    };
