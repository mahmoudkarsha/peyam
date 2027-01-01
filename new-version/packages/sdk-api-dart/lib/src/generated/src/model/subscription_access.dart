//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

/// `REMINDER`: the paid time is over, and everything works for 14 more days. `READ_ONLY`: changes are refused with `SUBSCRIPTION_ENDED`. Nothing is ever deleted because of it.
enum SubscriptionAccess {
  @JsonValue(r'FULL')
  FULL(r'FULL'),
  @JsonValue(r'REMINDER')
  REMINDER(r'REMINDER'),
  @JsonValue(r'READ_ONLY')
  READ_ONLY(r'READ_ONLY'),
  @JsonValue(r'unknown_default_open_api')
  unknownDefaultOpenApi(r'unknown_default_open_api');

  const SubscriptionAccess(this.value);

  final String value;

  @override
  String toString() => value;
}
