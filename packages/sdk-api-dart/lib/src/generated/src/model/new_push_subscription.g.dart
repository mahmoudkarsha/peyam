// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'new_push_subscription.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NewPushSubscription _$NewPushSubscriptionFromJson(Map<String, dynamic> json) =>
    $checkedCreate('NewPushSubscription', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['endpoint', 'keys']);
      final val = NewPushSubscription(
        endpoint: $checkedConvert('endpoint', (v) => v as String),
        keys: $checkedConvert(
          'keys',
          (v) => NewPushSubscriptionKeys.fromJson(v as Map<String, dynamic>),
        ),
      );
      return val;
    });

Map<String, dynamic> _$NewPushSubscriptionToJson(
  NewPushSubscription instance,
) => <String, dynamic>{
  'endpoint': instance.endpoint,
  'keys': instance.keys.toJson(),
};
