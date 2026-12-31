//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

/// `RECORDING` while the call goes on. Only a `READY` one can be opened.
enum RecordingStatus {
  @JsonValue(r'RECORDING')
  RECORDING(r'RECORDING'),
  @JsonValue(r'READY')
  READY(r'READY'),
  @JsonValue(r'FAILED')
  FAILED(r'FAILED'),
  @JsonValue(r'unknown_default_open_api')
  unknownDefaultOpenApi(r'unknown_default_open_api');

  const RecordingStatus(this.value);

  final String value;

  @override
  String toString() => value;
}
