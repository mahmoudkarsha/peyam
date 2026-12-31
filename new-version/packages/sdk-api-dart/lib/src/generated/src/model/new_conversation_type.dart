//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

enum NewConversationType {
  @JsonValue(r'GROUP')
  GROUP(r'GROUP'),
  @JsonValue(r'CHANNEL')
  CHANNEL(r'CHANNEL'),
  @JsonValue(r'unknown_default_open_api')
  unknownDefaultOpenApi(r'unknown_default_open_api');

  const NewConversationType(this.value);

  final String value;

  @override
  String toString() => value;
}
