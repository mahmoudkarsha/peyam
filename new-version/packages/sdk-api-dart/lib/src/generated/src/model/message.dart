//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/message_type.dart';
import 'package:sdk_api/src/generated/src/model/message_quote.dart';
import 'package:sdk_api/src/generated/src/model/message_call.dart';
import 'package:sdk_api/src/generated/src/model/message_file.dart';
import 'package:sdk_api/src/generated/src/model/person.dart';
import 'package:json_annotation/json_annotation.dart';

part 'message.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class Message {
  /// Returns a new [Message] instance.
  Message({
    required this.id,

    required this.clientMessageId,

    required this.conversationId,

    required this.number,

    required this.sender,

    required this.type,

    this.text,

    this.file,

    this.call,

    this.replyTo,

    required this.createdAt,

    required this.changedAt,

    this.editedAt,

    this.deletedAt,
  });

  @JsonKey(name: r'id', required: true, includeIfNull: false)
  final String id;

  /// What the sender's app called it. An app finds its own waiting message by it.
  @JsonKey(name: r'clientMessageId', required: true, includeIfNull: false)
  final String clientMessageId;

  @JsonKey(name: r'conversationId', required: true, includeIfNull: false)
  final String conversationId;

  /// Its place in the conversation: 1, 2, 3 and so on, without gaps. A missing number means that a message wasn't loaded.
  @JsonKey(name: r'number', required: true, includeIfNull: false)
  final int number;

  @JsonKey(name: r'sender', required: true, includeIfNull: false)
  final Person sender;

  @JsonKey(
    name: r'type',
    required: true,
    includeIfNull: false,
    unknownEnumValue: MessageType.unknownDefaultOpenApi,
  )
  final MessageType type;

  @JsonKey(name: r'text', required: false, includeIfNull: false)
  final String? text;

  @JsonKey(name: r'file', required: false, includeIfNull: false)
  final MessageFile? file;

  @JsonKey(name: r'call', required: false, includeIfNull: false)
  final MessageCall? call;

  @JsonKey(name: r'replyTo', required: false, includeIfNull: false)
  final MessageQuote? replyTo;

  @JsonKey(name: r'createdAt', required: true, includeIfNull: false)
  final DateTime createdAt;

  /// The last change of any kind.
  @JsonKey(name: r'changedAt', required: true, includeIfNull: false)
  final DateTime changedAt;

  /// Only when the sender changed the text.
  @JsonKey(name: r'editedAt', required: false, includeIfNull: false)
  final DateTime? editedAt;

  /// The message was deleted: text, file and quote are gone, and its number stays.
  @JsonKey(name: r'deletedAt', required: false, includeIfNull: false)
  final DateTime? deletedAt;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is Message &&
          other.id == id &&
          other.clientMessageId == clientMessageId &&
          other.conversationId == conversationId &&
          other.number == number &&
          other.sender == sender &&
          other.type == type &&
          other.text == text &&
          other.file == file &&
          other.call == call &&
          other.replyTo == replyTo &&
          other.createdAt == createdAt &&
          other.changedAt == changedAt &&
          other.editedAt == editedAt &&
          other.deletedAt == deletedAt;

  @override
  int get hashCode =>
      id.hashCode +
      clientMessageId.hashCode +
      conversationId.hashCode +
      number.hashCode +
      sender.hashCode +
      type.hashCode +
      text.hashCode +
      file.hashCode +
      call.hashCode +
      replyTo.hashCode +
      createdAt.hashCode +
      changedAt.hashCode +
      editedAt.hashCode +
      deletedAt.hashCode;

  factory Message.fromJson(Map<String, dynamic> json) =>
      _$MessageFromJson(json);

  Map<String, dynamic> toJson() => _$MessageToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
