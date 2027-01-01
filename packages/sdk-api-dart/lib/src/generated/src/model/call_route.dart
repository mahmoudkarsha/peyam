//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

/// The server chooses. `DIRECT`: from one person to the other, with offer and answer over the live connection. `MEDIA_SERVER`: groups, and every call that is recorded.
enum CallRoute {
  @JsonValue(r'DIRECT')
  DIRECT(r'DIRECT'),
  @JsonValue(r'MEDIA_SERVER')
  MEDIA_SERVER(r'MEDIA_SERVER'),
  @JsonValue(r'unknown_default_open_api')
  unknownDefaultOpenApi(r'unknown_default_open_api');

  const CallRoute(this.value);

  final String value;

  @override
  String toString() => value;
}
