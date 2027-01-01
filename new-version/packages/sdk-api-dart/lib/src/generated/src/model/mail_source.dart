//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

/// Where the mail server comes from. `MAIL_CATCHER` is only on a developer's computer.
enum MailSource {
  @JsonValue(r'CONSOLE')
  CONSOLE(r'CONSOLE'),
  @JsonValue(r'MAIL_CATCHER')
  MAIL_CATCHER(r'MAIL_CATCHER'),
  @JsonValue(r'NONE')
  NONE(r'NONE'),
  @JsonValue(r'unknown_default_open_api')
  unknownDefaultOpenApi(r'unknown_default_open_api');

  const MailSource(this.value);

  final String value;

  @override
  String toString() => value;
}
