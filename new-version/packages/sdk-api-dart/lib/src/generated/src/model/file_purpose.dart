//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

/// What the file is for. The two pictures are only JPEG, PNG, WebP or AVIF, at most 5 MB.
enum FilePurpose {
  @JsonValue(r'MESSAGE')
  MESSAGE(r'MESSAGE'),
  @JsonValue(r'MEMBER_PICTURE')
  MEMBER_PICTURE(r'MEMBER_PICTURE'),
  @JsonValue(r'CONVERSATION_PICTURE')
  CONVERSATION_PICTURE(r'CONVERSATION_PICTURE'),
  @JsonValue(r'unknown_default_open_api')
  unknownDefaultOpenApi(r'unknown_default_open_api');

  const FilePurpose(this.value);

  final String value;

  @override
  String toString() => value;
}
