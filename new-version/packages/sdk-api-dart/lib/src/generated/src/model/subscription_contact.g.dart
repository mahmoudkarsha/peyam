// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'subscription_contact.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SubscriptionContact _$SubscriptionContactFromJson(Map<String, dynamic> json) =>
    $checkedCreate('SubscriptionContact', json, ($checkedConvert) {
      final val = SubscriptionContact(
        email: $checkedConvert('email', (v) => v as String?),
        phone: $checkedConvert('phone', (v) => v as String?),
      );
      return val;
    });

Map<String, dynamic> _$SubscriptionContactToJson(
  SubscriptionContact instance,
) => <String, dynamic>{'email': ?instance.email, 'phone': ?instance.phone};
