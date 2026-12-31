//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

/// `RINGING`: it waits for your answer.
enum MyCallState {
  @JsonValue(r'NONE')
  NONE(r'NONE'),
  @JsonValue(r'RINGING')
  RINGING(r'RINGING'),
  @JsonValue(r'JOINED')
  JOINED(r'JOINED'),
  @JsonValue(r'unknown_default_open_api')
  unknownDefaultOpenApi(r'unknown_default_open_api');

  const MyCallState(this.value);

  final String value;

  @override
  String toString() => value;
}
