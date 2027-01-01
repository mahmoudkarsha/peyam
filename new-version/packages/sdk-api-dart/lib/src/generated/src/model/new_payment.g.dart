// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'new_payment.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NewPayment _$NewPaymentFromJson(Map<String, dynamic> json) =>
    $checkedCreate('NewPayment', json, ($checkedConvert) {
      $checkKeys(
        json,
        requiredKeys: const [
          'customerId',
          'months',
          'amountMinor',
          'currency',
          'receivedOn',
        ],
      );
      final val = NewPayment(
        customerId: $checkedConvert('customerId', (v) => v as String),
        planId: $checkedConvert('planId', (v) => v as String?),
        months: $checkedConvert('months', (v) => (v as num).toInt()),
        amountMinor: $checkedConvert('amountMinor', (v) => (v as num).toInt()),
        currency: $checkedConvert('currency', (v) => v as String),
        receivedOn: $checkedConvert(
          'receivedOn',
          (v) => DateTime.parse(v as String),
        ),
        note: $checkedConvert('note', (v) => v as String?),
      );
      return val;
    });

Map<String, dynamic> _$NewPaymentToJson(NewPayment instance) =>
    <String, dynamic>{
      'customerId': instance.customerId,
      'planId': ?instance.planId,
      'months': instance.months,
      'amountMinor': instance.amountMinor,
      'currency': instance.currency,
      'receivedOn': instance.receivedOn.toIso8601String(),
      'note': ?instance.note,
    };
