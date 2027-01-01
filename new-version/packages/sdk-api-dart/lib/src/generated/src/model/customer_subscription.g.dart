// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'customer_subscription.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CustomerSubscription _$CustomerSubscriptionFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('CustomerSubscription', json, ($checkedConvert) {
  $checkKeys(
    json,
    requiredKeys: const [
      'customer',
      'plan',
      'paidBy',
      'access',
      'paidUntil',
      'readOnlyFrom',
      'isCancelled',
      'limits',
      'extraLimits',
      'usage',
    ],
  );
  final val = CustomerSubscription(
    customer: $checkedConvert(
      'customer',
      (v) => CustomerRef.fromJson(v as Map<String, dynamic>),
    ),
    plan: $checkedConvert(
      'plan',
      (v) => PlanRef.fromJson(v as Map<String, dynamic>),
    ),
    nextPlan: $checkedConvert(
      'nextPlan',
      (v) => v == null ? null : PlanRef.fromJson(v as Map<String, dynamic>),
    ),
    paidBy: $checkedConvert(
      'paidBy',
      (v) => $enumDecode(
        _$PaidByEnumMap,
        v,
        unknownValue: PaidBy.unknownDefaultOpenApi,
      ),
    ),
    access: $checkedConvert(
      'access',
      (v) => $enumDecode(
        _$SubscriptionAccessEnumMap,
        v,
        unknownValue: SubscriptionAccess.unknownDefaultOpenApi,
      ),
    ),
    paidUntil: $checkedConvert('paidUntil', (v) => DateTime.parse(v as String)),
    readOnlyFrom: $checkedConvert(
      'readOnlyFrom',
      (v) => DateTime.parse(v as String),
    ),
    isCancelled: $checkedConvert('isCancelled', (v) => v as bool),
    limits: $checkedConvert(
      'limits',
      (v) => PlanLimits.fromJson(v as Map<String, dynamic>),
    ),
    extraLimits: $checkedConvert(
      'extraLimits',
      (v) => ExtraLimits.fromJson(v as Map<String, dynamic>),
    ),
    usage: $checkedConvert(
      'usage',
      (v) => SubscriptionUsage.fromJson(v as Map<String, dynamic>),
    ),
    note: $checkedConvert('note', (v) => v as String?),
  );
  return val;
});

Map<String, dynamic> _$CustomerSubscriptionToJson(
  CustomerSubscription instance,
) => <String, dynamic>{
  'customer': instance.customer.toJson(),
  'plan': instance.plan.toJson(),
  'nextPlan': ?instance.nextPlan?.toJson(),
  'paidBy': _$PaidByEnumMap[instance.paidBy]!,
  'access': _$SubscriptionAccessEnumMap[instance.access]!,
  'paidUntil': instance.paidUntil.toIso8601String(),
  'readOnlyFrom': instance.readOnlyFrom.toIso8601String(),
  'isCancelled': instance.isCancelled,
  'limits': instance.limits.toJson(),
  'extraLimits': instance.extraLimits.toJson(),
  'usage': instance.usage.toJson(),
  'note': ?instance.note,
};

const _$PaidByEnumMap = {
  PaidBy.TRIAL: 'TRIAL',
  PaidBy.HAND: 'HAND',
  PaidBy.unknownDefaultOpenApi: 'unknown_default_open_api',
};

const _$SubscriptionAccessEnumMap = {
  SubscriptionAccess.FULL: 'FULL',
  SubscriptionAccess.REMINDER: 'REMINDER',
  SubscriptionAccess.READ_ONLY: 'READ_ONLY',
  SubscriptionAccess.unknownDefaultOpenApi: 'unknown_default_open_api',
};
