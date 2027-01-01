// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'payment.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Payment _$PaymentFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('Payment', json, ($checkedConvert) {
  $checkKeys(
    json,
    requiredKeys: const [
      'id',
      'customer',
      'plan',
      'months',
      'amountMinor',
      'currency',
      'receivedOn',
      'paidFrom',
      'paidUntil',
      'recordedByName',
      'createdAt',
    ],
  );
  final val = Payment(
    id: $checkedConvert('id', (v) => v as String),
    customer: $checkedConvert(
      'customer',
      (v) => CustomerRef.fromJson(v as Map<String, dynamic>),
    ),
    plan: $checkedConvert(
      'plan',
      (v) => PlanRef.fromJson(v as Map<String, dynamic>),
    ),
    months: $checkedConvert('months', (v) => (v as num).toInt()),
    amountMinor: $checkedConvert('amountMinor', (v) => (v as num).toInt()),
    currency: $checkedConvert('currency', (v) => v as String),
    receivedOn: $checkedConvert(
      'receivedOn',
      (v) => DateTime.parse(v as String),
    ),
    paidFrom: $checkedConvert('paidFrom', (v) => DateTime.parse(v as String)),
    paidUntil: $checkedConvert('paidUntil', (v) => DateTime.parse(v as String)),
    note: $checkedConvert('note', (v) => v as String?),
    recordedByName: $checkedConvert('recordedByName', (v) => v as String),
    cancelReason: $checkedConvert('cancelReason', (v) => v as String?),
    cancelledAt: $checkedConvert(
      'cancelledAt',
      (v) => v == null ? null : DateTime.parse(v as String),
    ),
    createdAt: $checkedConvert('createdAt', (v) => DateTime.parse(v as String)),
  );
  return val;
});

Map<String, dynamic> _$PaymentToJson(Payment instance) => <String, dynamic>{
  'id': instance.id,
  'customer': instance.customer.toJson(),
  'plan': instance.plan.toJson(),
  'months': instance.months,
  'amountMinor': instance.amountMinor,
  'currency': instance.currency,
  'receivedOn': instance.receivedOn.toIso8601String(),
  'paidFrom': instance.paidFrom.toIso8601String(),
  'paidUntil': instance.paidUntil.toIso8601String(),
  'note': ?instance.note,
  'recordedByName': instance.recordedByName,
  'cancelReason': ?instance.cancelReason,
  'cancelledAt': ?instance.cancelledAt?.toIso8601String(),
  'createdAt': instance.createdAt.toIso8601String(),
};
