// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'customer_subscription_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CustomerSubscriptionList _$CustomerSubscriptionListFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('CustomerSubscriptionList', json, ($checkedConvert) {
  $checkKeys(json, requiredKeys: const ['items']);
  final val = CustomerSubscriptionList(
    items: $checkedConvert(
      'items',
      (v) => (v as List<dynamic>)
          .map((e) => CustomerSubscription.fromJson(e as Map<String, dynamic>))
          .toList(),
    ),
    nextCursor: $checkedConvert('nextCursor', (v) => v as String?),
  );
  return val;
});

Map<String, dynamic> _$CustomerSubscriptionListToJson(
  CustomerSubscriptionList instance,
) => <String, dynamic>{
  'items': instance.items.map((e) => e.toJson()).toList(),
  'nextCursor': ?instance.nextCursor,
};
