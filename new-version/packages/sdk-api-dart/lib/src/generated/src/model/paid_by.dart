//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

/// `TRIAL`: some days without paying, as the plan says, once for each customer. After a trial there are no 14 more days.
enum PaidBy {
  @JsonValue(r'TRIAL')
  TRIAL(r'TRIAL'),
  @JsonValue(r'HAND')
  HAND(r'HAND'),
  @JsonValue(r'unknown_default_open_api')
  unknownDefaultOpenApi(r'unknown_default_open_api');

  const PaidBy(this.value);

  final String value;

  @override
  String toString() => value;
}
