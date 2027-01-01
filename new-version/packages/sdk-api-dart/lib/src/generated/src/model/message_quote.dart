//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/message_type.dart';
import 'package:sdk_api/src/generated/src/model/person.dart';
import 'package:json_annotation/json_annotation.dart';

part 'message_quote.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class MessageQuote {
  /// Returns a new [MessageQuote] instance.
  MessageQuote({
    required this.id,

    required this.number,

    this.sender,

    required this.type,

    this.text,
  });

  @JsonKey(name: r'id', required: true, includeIfNull: false)
  final String id;

  @JsonKey(name: r'number', required: true, includeIfNull: false)
  final int number;

  @JsonKey(name: r'sender', required: false, includeIfNull: false)
  final Person? sender;

  @JsonKey(
    name: r'type',
    required: true,
    includeIfNull: false,
    unknownEnumValue: MessageType.unknownDefaultOpenApi,
  )
  final MessageType type;

  /// The first 200 characters.
  @JsonKey(name: r'text', required: false, includeIfNull: false)
  final String? text;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is MessageQuote &&
          other.id == id &&
          other.number == number &&
          other.sender == sender &&
          other.type == type &&
          other.text == text;

  @override
  int get hashCode =>
      id.hashCode +
      number.hashCode +
      sender.hashCode +
      type.hashCode +
      text.hashCode;

  factory MessageQuote.fromJson(Map<String, dynamic> json) =>
      _$MessageQuoteFromJson(json);

  Map<String, dynamic> toJson() => _$MessageQuoteToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
