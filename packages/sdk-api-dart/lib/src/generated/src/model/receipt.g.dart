// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'receipt.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Receipt _$ReceiptFromJson(Map<String, dynamic> json) =>
    $checkedCreate('Receipt', json, ($checkedConvert) {
      final val = Receipt(
        deliveredNumber: $checkedConvert(
          'deliveredNumber',
          (v) => (v as num?)?.toInt(),
        ),
        readNumber: $checkedConvert('readNumber', (v) => (v as num?)?.toInt()),
      );
      return val;
    });

Map<String, dynamic> _$ReceiptToJson(Receipt instance) => <String, dynamic>{
  'deliveredNumber': ?instance.deliveredNumber,
  'readNumber': ?instance.readNumber,
};
