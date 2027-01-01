//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

/// `NEARLY_FULL` from 80 % of the plan, `FULL` from 100 %: then new files are refused with `PLAN_LIMIT_REACHED`, and calls are still recorded.
enum StorageLevel {
  @JsonValue(r'NORMAL')
  NORMAL(r'NORMAL'),
  @JsonValue(r'NEARLY_FULL')
  NEARLY_FULL(r'NEARLY_FULL'),
  @JsonValue(r'FULL')
  FULL(r'FULL'),
  @JsonValue(r'unknown_default_open_api')
  unknownDefaultOpenApi(r'unknown_default_open_api');

  const StorageLevel(this.value);

  final String value;

  @override
  String toString() => value;
}
