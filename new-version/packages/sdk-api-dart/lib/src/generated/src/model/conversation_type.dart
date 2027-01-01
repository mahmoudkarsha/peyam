//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

/// `DIRECT` is between two people. In a `CHANNEL` only its admins write.
enum ConversationType {
  @JsonValue(r'DIRECT')
  DIRECT(r'DIRECT'),
  @JsonValue(r'GROUP')
  GROUP(r'GROUP'),
  @JsonValue(r'CHANNEL')
  CHANNEL(r'CHANNEL'),
  @JsonValue(r'unknown_default_open_api')
  unknownDefaultOpenApi(r'unknown_default_open_api');

  const ConversationType(this.value);

  final String value;

  @override
  String toString() => value;
}
