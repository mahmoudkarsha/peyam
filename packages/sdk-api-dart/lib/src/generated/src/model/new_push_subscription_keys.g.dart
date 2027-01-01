// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'new_push_subscription_keys.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NewPushSubscriptionKeys _$NewPushSubscriptionKeysFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('NewPushSubscriptionKeys', json, ($checkedConvert) {
  $checkKeys(json, requiredKeys: const ['p256dh', 'auth']);
  final val = NewPushSubscriptionKeys(
    p256dh: $checkedConvert('p256dh', (v) => v as String),
    auth: $checkedConvert('auth', (v) => v as String),
  );
  return val;
});

Map<String, dynamic> _$NewPushSubscriptionKeysToJson(
  NewPushSubscriptionKeys instance,
) => <String, dynamic>{'p256dh': instance.p256dh, 'auth': instance.auth};
