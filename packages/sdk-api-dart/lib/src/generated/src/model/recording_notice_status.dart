//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

/// `NONE`: there is nothing to tell this person. `PENDING`: show the notice until they confirm it.
enum RecordingNoticeStatus {
  @JsonValue(r'NONE')
  NONE(r'NONE'),
  @JsonValue(r'PENDING')
  PENDING(r'PENDING'),
  @JsonValue(r'CONFIRMED')
  CONFIRMED(r'CONFIRMED'),
  @JsonValue(r'unknown_default_open_api')
  unknownDefaultOpenApi(r'unknown_default_open_api');

  const RecordingNoticeStatus(this.value);

  final String value;

  @override
  String toString() => value;
}
