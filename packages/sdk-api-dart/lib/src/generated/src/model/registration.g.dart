// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'registration.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Registration _$RegistrationFromJson(Map<String, dynamic> json) =>
    $checkedCreate('Registration', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['registrationEnabled']);
      final val = Registration(
        registrationEnabled: $checkedConvert(
          'registrationEnabled',
          (v) => v as bool,
        ),
        invitedEmail: $checkedConvert('invitedEmail', (v) => v as String?),
      );
      return val;
    });

Map<String, dynamic> _$RegistrationToJson(Registration instance) =>
    <String, dynamic>{
      'registrationEnabled': instance.registrationEnabled,
      'invitedEmail': ?instance.invitedEmail,
    };
