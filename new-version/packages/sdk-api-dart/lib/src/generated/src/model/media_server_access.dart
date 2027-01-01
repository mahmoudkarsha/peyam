//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'media_server_access.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class MediaServerAccess {
  /// Returns a new [MediaServerAccess] instance.
  MediaServerAccess({
    required this.url,

    required this.token,

    required this.expiresAt,
  });

  @JsonKey(name: r'url', required: true, includeIfNull: false)
  final String url;

  /// For one person and this call. Never stored or logged.
  @JsonKey(name: r'token', required: true, includeIfNull: false)
  final String token;

  @JsonKey(name: r'expiresAt', required: true, includeIfNull: false)
  final DateTime expiresAt;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is MediaServerAccess &&
          other.url == url &&
          other.token == token &&
          other.expiresAt == expiresAt;

  @override
  int get hashCode => url.hashCode + token.hashCode + expiresAt.hashCode;

  factory MediaServerAccess.fromJson(Map<String, dynamic> json) =>
      _$MediaServerAccessFromJson(json);

  Map<String, dynamic> toJson() => _$MediaServerAccessToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
