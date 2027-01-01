// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'subscription.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Subscription _$SubscriptionFromJson(Map<String, dynamic> json) =>
    $checkedCreate('Subscription', json, ($checkedConvert) {
      $checkKeys(
        json,
        requiredKeys: const [
          'plan',
          'paidBy',
          'access',
          'paidUntil',
          'isCancelled',
          'limits',
          'usage',
          'contact',
        ],
      );
      final val = Subscription(
        plan: $checkedConvert(
          'plan',
          (v) => PlanRef.fromJson(v as Map<String, dynamic>),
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
        paidUntil: $checkedConvert(
          'paidUntil',
          (v) => DateTime.parse(v as String),
        ),
        readOnlyFrom: $checkedConvert(
          'readOnlyFrom',
          (v) => v == null ? null : DateTime.parse(v as String),
        ),
        isCancelled: $checkedConvert('isCancelled', (v) => v as bool),
        limits: $checkedConvert(
          'limits',
          (v) => PlanLimits.fromJson(v as Map<String, dynamic>),
        ),
        usage: $checkedConvert(
          'usage',
          (v) => SubscriptionUsage.fromJson(v as Map<String, dynamic>),
        ),
        contact: $checkedConvert(
          'contact',
          (v) => SubscriptionContact.fromJson(v as Map<String, dynamic>),
        ),
      );
      return val;
    });

Map<String, dynamic> _$SubscriptionToJson(Subscription instance) =>
    <String, dynamic>{
      'plan': instance.plan.toJson(),
      'paidBy': _$PaidByEnumMap[instance.paidBy]!,
      'access': _$SubscriptionAccessEnumMap[instance.access]!,
      'paidUntil': instance.paidUntil.toIso8601String(),
      'readOnlyFrom': ?instance.readOnlyFrom?.toIso8601String(),
      'isCancelled': instance.isCancelled,
      'limits': instance.limits.toJson(),
      'usage': instance.usage.toJson(),
      'contact': instance.contact.toJson(),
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
