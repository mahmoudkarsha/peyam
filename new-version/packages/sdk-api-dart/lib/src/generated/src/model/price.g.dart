// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'price.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Price _$PriceFromJson(Map<String, dynamic> json) =>
    $checkedCreate('Price', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['amountMinor', 'currency']);
      final val = Price(
        amountMinor: $checkedConvert('amountMinor', (v) => (v as num).toInt()),
        currency: $checkedConvert('currency', (v) => v as String),
      );
      return val;
    });

Map<String, dynamic> _$PriceToJson(Price instance) => <String, dynamic>{
  'amountMinor': instance.amountMinor,
  'currency': instance.currency,
};
