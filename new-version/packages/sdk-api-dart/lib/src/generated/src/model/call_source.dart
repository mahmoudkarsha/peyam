//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

enum CallSource {
  @JsonValue(r'MICROPHONE')
  MICROPHONE(r'MICROPHONE'),
  @JsonValue(r'CAMERA')
  CAMERA(r'CAMERA'),
  @JsonValue(r'SCREEN')
  SCREEN(r'SCREEN'),
  @JsonValue(r'unknown_default_open_api')
  unknownDefaultOpenApi(r'unknown_default_open_api');

  const CallSource(this.value);

  final String value;

  @override
  String toString() => value;
}
