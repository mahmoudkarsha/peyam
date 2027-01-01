// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'customer_subscription_changes.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CustomerSubscriptionChanges _$CustomerSubscriptionChangesFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('CustomerSubscriptionChanges', json, ($checkedConvert) {
  final val = CustomerSubscriptionChanges(
    planId: $checkedConvert('planId', (v) => v as String?),
    paidUntil: $checkedConvert(
      'paidUntil',
      (v) => v == null ? null : DateTime.parse(v as String),
    ),
    isCancelled: $checkedConvert('isCancelled', (v) => v as bool?),
    extraLimits: $checkedConvert(
      'extraLimits',
      (v) => v == null ? null : ExtraLimits.fromJson(v as Map<String, dynamic>),
    ),
    note: $checkedConvert('note', (v) => v as String?),
  );
  return val;
});

Map<String, dynamic> _$CustomerSubscriptionChangesToJson(
  CustomerSubscriptionChanges instance,
) => <String, dynamic>{
  'planId': ?instance.planId,
  'paidUntil': ?instance.paidUntil?.toIso8601String(),
  'isCancelled': ?instance.isCancelled,
  'extraLimits': ?instance.extraLimits?.toJson(),
  'note': ?instance.note,
};
