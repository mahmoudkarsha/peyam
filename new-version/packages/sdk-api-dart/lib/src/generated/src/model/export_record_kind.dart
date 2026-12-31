//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

enum ExportRecordKind {
  @JsonValue(r'ORGANIZATION')
  ORGANIZATION(r'ORGANIZATION'),
  @JsonValue(r'MEMBER')
  MEMBER(r'MEMBER'),
  @JsonValue(r'CONVERSATION')
  CONVERSATION(r'CONVERSATION'),
  @JsonValue(r'MESSAGE')
  MESSAGE(r'MESSAGE'),
  @JsonValue(r'END')
  END(r'END'),
  @JsonValue(r'unknown_default_open_api')
  unknownDefaultOpenApi(r'unknown_default_open_api');

  const ExportRecordKind(this.value);

  final String value;

  @override
  String toString() => value;
}
