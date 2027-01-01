//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'me_user.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class MeUser {
  /// Returns a new [MeUser] instance.
  MeUser({
    required this.id,

    required this.email,

    required this.name,

    required this.locale,
  });

  @JsonKey(name: r'id', required: true, includeIfNull: false)
  final String id;

  @JsonKey(name: r'email', required: true, includeIfNull: false)
  final String email;

  @JsonKey(name: r'name', required: true, includeIfNull: false)
  final String name;

  /// A language of the apps and the emails, as ISO 639 writes it: Kurdish, Arabic, Turkish and English.
  @JsonKey(name: r'locale', required: true, includeIfNull: true)
  final Object? locale;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is MeUser &&
          other.id == id &&
          other.email == email &&
          other.name == name &&
          other.locale == locale;

  @override
  int get hashCode =>
      id.hashCode +
      email.hashCode +
      name.hashCode +
      (locale == null ? 0 : locale.hashCode);

  factory MeUser.fromJson(Map<String, dynamic> json) => _$MeUserFromJson(json);

  Map<String, dynamic> toJson() => _$MeUserToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
