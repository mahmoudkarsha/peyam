//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

/// Tell the user only that the file wasn't accepted.
enum FileRejectReason {
  @JsonValue(r'MISSING')
  MISSING(r'MISSING'),
  @JsonValue(r'WRONG_TYPE')
  WRONG_TYPE(r'WRONG_TYPE'),
  @JsonValue(r'UNREADABLE')
  UNREADABLE(r'UNREADABLE'),
  @JsonValue(r'VIRUS')
  VIRUS(r'VIRUS'),
  @JsonValue(r'unknown_default_open_api')
  unknownDefaultOpenApi(r'unknown_default_open_api');

  const FileRejectReason(this.value);

  final String value;

  @override
  String toString() => value;
}
