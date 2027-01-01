//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/organization_role.dart';
import 'package:json_annotation/json_annotation.dart';

part 'organization_member.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class OrganizationMember {
  /// Returns a new [OrganizationMember] instance.
  OrganizationMember({
    required this.userId,

    required this.name,

    required this.email,

    required this.role,

    required this.banned,

    required this.createdAt,
  });

  @JsonKey(name: r'userId', required: true, includeIfNull: false)
  final String userId;

  @JsonKey(name: r'name', required: true, includeIfNull: false)
  final String name;

  @JsonKey(name: r'email', required: true, includeIfNull: false)
  final String email;

  @JsonKey(
    name: r'role',
    required: true,
    includeIfNull: false,
    unknownEnumValue: OrganizationRole.unknownDefaultOpenApi,
  )
  final OrganizationRole role;

  /// Banned from the whole platform.
  @JsonKey(name: r'banned', required: true, includeIfNull: false)
  final bool banned;

  @JsonKey(name: r'createdAt', required: true, includeIfNull: false)
  final DateTime createdAt;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is OrganizationMember &&
          other.userId == userId &&
          other.name == name &&
          other.email == email &&
          other.role == role &&
          other.banned == banned &&
          other.createdAt == createdAt;

  @override
  int get hashCode =>
      userId.hashCode +
      name.hashCode +
      email.hashCode +
      role.hashCode +
      banned.hashCode +
      createdAt.hashCode;

  factory OrganizationMember.fromJson(Map<String, dynamic> json) =>
      _$OrganizationMemberFromJson(json);

  Map<String, dynamic> toJson() => _$OrganizationMemberToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
