// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'payment_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PaymentList _$PaymentListFromJson(Map<String, dynamic> json) =>
    $checkedCreate('PaymentList', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['items']);
      final val = PaymentList(
        items: $checkedConvert(
          'items',
          (v) => (v as List<dynamic>)
              .map((e) => Payment.fromJson(e as Map<String, dynamic>))
              .toList(),
        ),
        nextCursor: $checkedConvert('nextCursor', (v) => v as String?),
      );
      return val;
    });

Map<String, dynamic> _$PaymentListToJson(PaymentList instance) =>
    <String, dynamic>{
      'items': instance.items.map((e) => e.toJson()).toList(),
      'nextCursor': ?instance.nextCursor,
    };
