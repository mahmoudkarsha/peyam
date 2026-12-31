// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'conversation_receipt.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ConversationReceipt _$ConversationReceiptFromJson(Map<String, dynamic> json) =>
    $checkedCreate('ConversationReceipt', json, ($checkedConvert) {
      $checkKeys(
        json,
        requiredKeys: const [
          'conversationId',
          'userId',
          'deliveredNumber',
          'readNumber',
        ],
      );
      final val = ConversationReceipt(
        conversationId: $checkedConvert('conversationId', (v) => v as String),
        userId: $checkedConvert('userId', (v) => v as String),
        deliveredNumber: $checkedConvert(
          'deliveredNumber',
          (v) => (v as num).toInt(),
        ),
        readNumber: $checkedConvert('readNumber', (v) => (v as num).toInt()),
        deliveredToAllNumber: $checkedConvert(
          'deliveredToAllNumber',
          (v) => (v as num?)?.toInt(),
        ),
        readByAllNumber: $checkedConvert(
          'readByAllNumber',
          (v) => (v as num?)?.toInt(),
        ),
      );
      return val;
    });

Map<String, dynamic> _$ConversationReceiptToJson(
  ConversationReceipt instance,
) => <String, dynamic>{
  'conversationId': instance.conversationId,
  'userId': instance.userId,
  'deliveredNumber': instance.deliveredNumber,
  'readNumber': instance.readNumber,
  'deliveredToAllNumber': ?instance.deliveredToAllNumber,
  'readByAllNumber': ?instance.readByAllNumber,
};
