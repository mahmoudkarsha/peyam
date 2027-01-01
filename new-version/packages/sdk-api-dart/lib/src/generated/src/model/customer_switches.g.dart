// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'customer_switches.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CustomerSwitches _$CustomerSwitchesFromJson(Map<String, dynamic> json) =>
    $checkedCreate('CustomerSwitches', json, ($checkedConvert) {
      $checkKeys(
        json,
        requiredKeys: const ['loginEnabled', 'registrationEnabled'],
      );
      final val = CustomerSwitches(
        loginEnabled: $checkedConvert('loginEnabled', (v) => v as bool),
        registrationEnabled: $checkedConvert(
          'registrationEnabled',
          (v) => v as bool,
        ),
      );
      return val;
    });

Map<String, dynamic> _$CustomerSwitchesToJson(CustomerSwitches instance) =>
    <String, dynamic>{
      'loginEnabled': instance.loginEnabled,
      'registrationEnabled': instance.registrationEnabled,
    };
