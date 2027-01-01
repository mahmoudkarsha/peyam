//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

/// `CALL` is made by the server when a call ends.
enum MessageType {
  @JsonValue(r'TEXT')
  TEXT(r'TEXT'),
  @JsonValue(r'FILE')
  FILE(r'FILE'),
  @JsonValue(r'IMAGE')
  IMAGE(r'IMAGE'),
  @JsonValue(r'AUDIO')
  AUDIO(r'AUDIO'),
  @JsonValue(r'VOICE')
  VOICE(r'VOICE'),
  @JsonValue(r'VIDEO')
  VIDEO(r'VIDEO'),
  @JsonValue(r'LIKE')
  LIKE(r'LIKE'),
  @JsonValue(r'CALL')
  CALL(r'CALL'),
  @JsonValue(r'unknown_default_open_api')
  unknownDefaultOpenApi(r'unknown_default_open_api');

  const MessageType(this.value);

  final String value;

  @override
  String toString() => value;
}
