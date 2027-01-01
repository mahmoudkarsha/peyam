// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'confirmed.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Confirmed _$ConfirmedFromJson(Map<String, dynamic> json) =>
    $checkedCreate('Confirmed', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['confirmation']);
      final val = Confirmed(
        confirmation: $checkedConvert(
          'confirmation',
          (v) => Confirmation.fromJson(v as Map<String, dynamic>),
        ),
      );
      return val;
    });

Map<String, dynamic> _$ConfirmedToJson(Confirmed instance) => <String, dynamic>{
  'confirmation': instance.confirmation.toJson(),
};
