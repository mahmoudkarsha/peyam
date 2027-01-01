//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/new_message_type.dart';
import 'package:json_annotation/json_annotation.dart';

part 'new_message.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class NewMessage {
  /// Returns a new [NewMessage] instance.
  NewMessage({
    required this.clientMessageId,

    required this.type,

    this.text,

    this.fileId,

    this.replyToMessageId,
  });

  /// Made by the app, once for each message. Sent again with the same ID, the answer is the stored message.
  @JsonKey(name: r'clientMessageId', required: true, includeIfNull: false)
  final String clientMessageId;

  @JsonKey(
    name: r'type',
    required: true,
    includeIfNull: false,
    unknownEnumValue: NewMessageType.unknownDefaultOpenApi,
  )
  final NewMessageType type;

  @JsonKey(name: r'text', required: false, includeIfNull: false)
  final String? text;

  /// A `READY` file of your own with the purpose `MESSAGE`.
  @JsonKey(name: r'fileId', required: false, includeIfNull: false)
  final String? fileId;

  /// A message of the same conversation.
  @JsonKey(name: r'replyToMessageId', required: false, includeIfNull: false)
  final String? replyToMessageId;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is NewMessage &&
          other.clientMessageId == clientMessageId &&
          other.type == type &&
          other.text == text &&
          other.fileId == fileId &&
          other.replyToMessageId == replyToMessageId;

  @override
  int get hashCode =>
      clientMessageId.hashCode +
      type.hashCode +
      text.hashCode +
      fileId.hashCode +
      replyToMessageId.hashCode;

  factory NewMessage.fromJson(Map<String, dynamic> json) =>
      _$NewMessageFromJson(json);

  Map<String, dynamic> toJson() => _$NewMessageToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
