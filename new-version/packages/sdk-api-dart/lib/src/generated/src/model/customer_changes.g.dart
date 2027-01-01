// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'customer_changes.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CustomerChanges _$CustomerChangesFromJson(Map<String, dynamic> json) =>
    $checkedCreate('CustomerChanges', json, ($checkedConvert) {
      final val = CustomerChanges(
        maxOrganizations: $checkedConvert(
          'maxOrganizations',
          (v) => (v as num?)?.toInt(),
        ),
        loginEnabled: $checkedConvert('loginEnabled', (v) => v as bool?),
        registrationEnabled: $checkedConvert(
          'registrationEnabled',
          (v) => v as bool?,
        ),
      );
      return val;
    });

Map<String, dynamic> _$CustomerChangesToJson(CustomerChanges instance) =>
    <String, dynamic>{
      'maxOrganizations': ?instance.maxOrganizations,
      'loginEnabled': ?instance.loginEnabled,
      'registrationEnabled': ?instance.registrationEnabled,
    };
