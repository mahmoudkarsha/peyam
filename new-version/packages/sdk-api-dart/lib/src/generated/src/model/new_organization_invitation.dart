//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/invited_role.dart';
import 'package:json_annotation/json_annotation.dart';

part 'new_organization_invitation.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class NewOrganizationInvitation {
  /// Returns a new [NewOrganizationInvitation] instance.
  NewOrganizationInvitation({
    required this.email,

    required this.role,

    this.locale,
  });

  @JsonKey(name: r'email', required: true, includeIfNull: false)
  final String email;

  @JsonKey(
    name: r'role',
    required: true,
    includeIfNull: false,
    unknownEnumValue: InvitedRole.unknownDefaultOpenApi,
  )
  final InvitedRole role;

  /// The language of the email. Missing means the one that the request names in `Accept-Language`, else `en`.
  @JsonKey(name: r'locale', required: false, includeIfNull: false)
  final Object? locale;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is NewOrganizationInvitation &&
          other.email == email &&
          other.role == role &&
          other.locale == locale;

  @override
  int get hashCode =>
      email.hashCode + role.hashCode + (locale == null ? 0 : locale.hashCode);

  factory NewOrganizationInvitation.fromJson(Map<String, dynamic> json) =>
      _$NewOrganizationInvitationFromJson(json);

  Map<String, dynamic> toJson() => _$NewOrganizationInvitationToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
