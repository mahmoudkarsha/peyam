// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'confirmation.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Confirmation _$ConfirmationFromJson(Map<String, dynamic> json) =>
    $checkedCreate('Confirmation', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['password', 'code']);
      final val = Confirmation(
        password: $checkedConvert('password', (v) => v as String),
        code: $checkedConvert('code', (v) => v as String),
      );
      return val;
    });

Map<String, dynamic> _$ConfirmationToJson(Confirmation instance) =>
    <String, dynamic>{'password': instance.password, 'code': instance.code};
