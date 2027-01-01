// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'payment_cancellation.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PaymentCancellation _$PaymentCancellationFromJson(Map<String, dynamic> json) =>
    $checkedCreate('PaymentCancellation', json, ($checkedConvert) {
      final val = PaymentCancellation(
        reason: $checkedConvert('reason', (v) => v as String?),
      );
      return val;
    });

Map<String, dynamic> _$PaymentCancellationToJson(
  PaymentCancellation instance,
) => <String, dynamic>{'reason': ?instance.reason};
