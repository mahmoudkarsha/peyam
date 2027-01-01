//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

/// At most 320, 1024 or 2048 pixels on the longer side.
enum PictureSize {
  @JsonValue(r'SMALL')
  SMALL(r'SMALL'),
  @JsonValue(r'MEDIUM')
  MEDIUM(r'MEDIUM'),
  @JsonValue(r'LARGE')
  LARGE(r'LARGE'),
  @JsonValue(r'unknown_default_open_api')
  unknownDefaultOpenApi(r'unknown_default_open_api');

  const PictureSize(this.value);

  final String value;

  @override
  String toString() => value;
}
