//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

/// `ONGOING` from the moment that somebody answered.
enum CallStatus {
  @JsonValue(r'RINGING')
  RINGING(r'RINGING'),
  @JsonValue(r'ONGOING')
  ONGOING(r'ONGOING'),
  @JsonValue(r'unknown_default_open_api')
  unknownDefaultOpenApi(r'unknown_default_open_api');

  const CallStatus(this.value);

  final String value;

  @override
  String toString() => value;
}
