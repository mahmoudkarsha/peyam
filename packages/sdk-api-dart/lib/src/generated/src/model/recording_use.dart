//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

enum RecordingUse {
  @JsonValue(r'PLAY')
  PLAY(r'PLAY'),
  @JsonValue(r'DOWNLOAD')
  DOWNLOAD(r'DOWNLOAD'),
  @JsonValue(r'unknown_default_open_api')
  unknownDefaultOpenApi(r'unknown_default_open_api');

  const RecordingUse(this.value);

  final String value;

  @override
  String toString() => value;
}
