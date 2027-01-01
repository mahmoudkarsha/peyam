//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/member_role.dart';
import 'package:json_annotation/json_annotation.dart';

part 'new_member.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class NewMember {
  /// Returns a new [NewMember] instance.
  NewMember({
    required this.name,

    required this.email,

    required this.role,

    required this.temporaryPassword,

    this.handle,

    this.createsGroups = false,
  });

  @JsonKey(name: r'name', required: true, includeIfNull: false)
  final String name;

  @JsonKey(name: r'email', required: true, includeIfNull: false)
  final String email;

  @JsonKey(
    name: r'role',
    required: true,
    includeIfNull: false,
    unknownEnumValue: MemberRole.unknownDefaultOpenApi,
  )
  final MemberRole role;

  /// Works once, to choose a password of their own. It is in no answer, email or log: whoever adds the person tells them.
  @JsonKey(name: r'temporaryPassword', required: true, includeIfNull: false)
  final String temporaryPassword;

  /// Made from the email address when it is missing.
  @JsonKey(name: r'handle', required: false, includeIfNull: false)
  final String? handle;

  @JsonKey(
    defaultValue: false,
    name: r'createsGroups',
    required: false,
    includeIfNull: false,
  )
  final bool? createsGroups;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is NewMember &&
          other.name == name &&
          other.email == email &&
          other.role == role &&
          other.temporaryPassword == temporaryPassword &&
          other.handle == handle &&
          other.createsGroups == createsGroups;

  @override
  int get hashCode =>
      name.hashCode +
      email.hashCode +
      role.hashCode +
      temporaryPassword.hashCode +
      handle.hashCode +
      createsGroups.hashCode;

  factory NewMember.fromJson(Map<String, dynamic> json) =>
      _$NewMemberFromJson(json);

  Map<String, dynamic> toJson() => _$NewMemberToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
