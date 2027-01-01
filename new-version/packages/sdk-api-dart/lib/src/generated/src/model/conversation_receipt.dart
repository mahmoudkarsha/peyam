//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'conversation_receipt.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class ConversationReceipt {
  /// Returns a new [ConversationReceipt] instance.
  ConversationReceipt({
    required this.conversationId,

    required this.userId,

    required this.deliveredNumber,

    required this.readNumber,

    this.deliveredToAllNumber,

    this.readByAllNumber,
  });

  @JsonKey(name: r'conversationId', required: true, includeIfNull: false)
  final String conversationId;

  @JsonKey(name: r'userId', required: true, includeIfNull: false)
  final String userId;

  @JsonKey(name: r'deliveredNumber', required: true, includeIfNull: false)
  final int deliveredNumber;

  @JsonKey(name: r'readNumber', required: true, includeIfNull: false)
  final int readNumber;

  /// As in `Conversation`.
  @JsonKey(name: r'deliveredToAllNumber', required: false, includeIfNull: false)
  final int? deliveredToAllNumber;

  /// As in `Conversation`.
  @JsonKey(name: r'readByAllNumber', required: false, includeIfNull: false)
  final int? readByAllNumber;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ConversationReceipt &&
          other.conversationId == conversationId &&
          other.userId == userId &&
          other.deliveredNumber == deliveredNumber &&
          other.readNumber == readNumber &&
          other.deliveredToAllNumber == deliveredToAllNumber &&
          other.readByAllNumber == readByAllNumber;

  @override
  int get hashCode =>
      conversationId.hashCode +
      userId.hashCode +
      deliveredNumber.hashCode +
      readNumber.hashCode +
      deliveredToAllNumber.hashCode +
      readByAllNumber.hashCode;

  factory ConversationReceipt.fromJson(Map<String, dynamic> json) =>
      _$ConversationReceiptFromJson(json);

  Map<String, dynamic> toJson() => _$ConversationReceiptToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
