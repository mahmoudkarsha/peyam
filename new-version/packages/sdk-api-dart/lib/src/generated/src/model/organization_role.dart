//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

enum OrganizationRole {
  @JsonValue(r'OWNER')
  OWNER(r'OWNER'),
  @JsonValue(r'ADMIN')
  ADMIN(r'ADMIN'),
  @JsonValue(r'MEMBER')
  MEMBER(r'MEMBER'),
  @JsonValue(r'unknown_default_open_api')
  unknownDefaultOpenApi(r'unknown_default_open_api');

  const OrganizationRole(this.value);

  final String value;

  @override
  String toString() => value;
}
