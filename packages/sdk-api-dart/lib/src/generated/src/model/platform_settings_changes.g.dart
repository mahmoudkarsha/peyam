// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'platform_settings_changes.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlatformSettingsChanges _$PlatformSettingsChangesFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('PlatformSettingsChanges', json, ($checkedConvert) {
  final val = PlatformSettingsChanges(
    loginEnabled: $checkedConvert('loginEnabled', (v) => v as bool?),
    registrationEnabled: $checkedConvert(
      'registrationEnabled',
      (v) => v as bool?,
    ),
  );
  return val;
});

Map<String, dynamic> _$PlatformSettingsChangesToJson(
  PlatformSettingsChanges instance,
) => <String, dynamic>{
  'loginEnabled': ?instance.loginEnabled,
  'registrationEnabled': ?instance.registrationEnabled,
};
