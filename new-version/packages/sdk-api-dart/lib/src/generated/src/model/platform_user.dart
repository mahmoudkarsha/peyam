//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'platform_user.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class PlatformUser {
  /// Returns a new [PlatformUser] instance.
  PlatformUser({
    required this.id,

    required this.name,

    required this.email,

    required this.emailVerified,

    required this.role,

    required this.banned,

    this.banReason,

    this.banExpiresAt,

    required this.twoFactorEnabled,

    required this.createdAt,
  });

  @JsonKey(name: r'id', required: true, includeIfNull: false)
  final String id;

  @JsonKey(name: r'name', required: true, includeIfNull: false)
  final String name;

  @JsonKey(name: r'email', required: true, includeIfNull: false)
  final String email;

  @JsonKey(name: r'emailVerified', required: true, includeIfNull: false)
  final bool emailVerified;

  @JsonKey(
    name: r'role',
    required: true,
    includeIfNull: false,
    unknownEnumValue: PlatformUserRoleEnum.unknownDefaultOpenApi,
  )
  final PlatformUserRoleEnum role;

  @JsonKey(name: r'banned', required: true, includeIfNull: false)
  final bool banned;

  @JsonKey(name: r'banReason', required: false, includeIfNull: false)
  final String? banReason;

  @JsonKey(name: r'banExpiresAt', required: false, includeIfNull: false)
  final DateTime? banExpiresAt;

  @JsonKey(name: r'twoFactorEnabled', required: true, includeIfNull: false)
  final bool twoFactorEnabled;

  @JsonKey(name: r'createdAt', required: true, includeIfNull: false)
  final DateTime createdAt;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is PlatformUser &&
          other.id == id &&
          other.name == name &&
          other.email == email &&
          other.emailVerified == emailVerified &&
          other.role == role &&
          other.banned == banned &&
          other.banReason == banReason &&
          other.banExpiresAt == banExpiresAt &&
          other.twoFactorEnabled == twoFactorEnabled &&
          other.createdAt == createdAt;

  @override
  int get hashCode =>
      id.hashCode +
      name.hashCode +
      email.hashCode +
      emailVerified.hashCode +
      role.hashCode +
      banned.hashCode +
      banReason.hashCode +
      banExpiresAt.hashCode +
      twoFactorEnabled.hashCode +
      createdAt.hashCode;

  factory PlatformUser.fromJson(Map<String, dynamic> json) =>
      _$PlatformUserFromJson(json);

  Map<String, dynamic> toJson() => _$PlatformUserToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}

enum PlatformUserRoleEnum {
  @JsonValue(r'USER')
  USER(r'USER'),
  @JsonValue(r'SUPER_ADMIN')
  SUPER_ADMIN(r'SUPER_ADMIN'),
  @JsonValue(r'unknown_default_open_api')
  unknownDefaultOpenApi(r'unknown_default_open_api');

  const PlatformUserRoleEnum(this.value);

  final String value;

  @override
  String toString() => value;
}
