//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

enum SubscriptionFilter {
  @JsonValue(r'ENDS_SOON')
  ENDS_SOON(r'ENDS_SOON'),
  @JsonValue(r'LATE')
  LATE(r'LATE'),
  @JsonValue(r'STORAGE_NEARLY_FULL')
  STORAGE_NEARLY_FULL(r'STORAGE_NEARLY_FULL'),
  @JsonValue(r'unknown_default_open_api')
  unknownDefaultOpenApi(r'unknown_default_open_api');

  const SubscriptionFilter(this.value);

  final String value;

  @override
  String toString() => value;
}
