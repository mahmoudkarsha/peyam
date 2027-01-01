//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

enum MailTestReason {
  @JsonValue(r'HOST_NOT_FOUND')
  HOST_NOT_FOUND(r'HOST_NOT_FOUND'),
  @JsonValue(r'NO_CONNECTION')
  NO_CONNECTION(r'NO_CONNECTION'),
  @JsonValue(r'TIMEOUT')
  TIMEOUT(r'TIMEOUT'),
  @JsonValue(r'NO_ENCRYPTION')
  NO_ENCRYPTION(r'NO_ENCRYPTION'),
  @JsonValue(r'LOGIN_REFUSED')
  LOGIN_REFUSED(r'LOGIN_REFUSED'),
  @JsonValue(r'SENDER_REFUSED')
  SENDER_REFUSED(r'SENDER_REFUSED'),
  @JsonValue(r'REFUSED')
  REFUSED(r'REFUSED'),
  @JsonValue(r'unknown_default_open_api')
  unknownDefaultOpenApi(r'unknown_default_open_api');

  const MailTestReason(this.value);

  final String value;

  @override
  String toString() => value;
}
