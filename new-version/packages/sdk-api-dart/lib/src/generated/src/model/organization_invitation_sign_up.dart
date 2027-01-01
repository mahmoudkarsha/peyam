//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'organization_invitation_sign_up.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class OrganizationInvitationSignUp {
  /// Returns a new [OrganizationInvitationSignUp] instance.
  OrganizationInvitationSignUp({
    required this.token,

    required this.name,

    required this.password,

    this.locale,
  });

  /// The last part of the link in the email.
  @JsonKey(name: r'token', required: true, includeIfNull: false)
  final String token;

  @JsonKey(name: r'name', required: true, includeIfNull: false)
  final String name;

  @JsonKey(name: r'password', required: true, includeIfNull: false)
  final String password;

  /// The language of their apps and emails. Missing means the one that the request names in `Accept-Language`, else `en`.
  @JsonKey(name: r'locale', required: false, includeIfNull: false)
  final Object? locale;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is OrganizationInvitationSignUp &&
          other.token == token &&
          other.name == name &&
          other.password == password &&
          other.locale == locale;

  @override
  int get hashCode =>
      token.hashCode +
      name.hashCode +
      password.hashCode +
      (locale == null ? 0 : locale.hashCode);

  factory OrganizationInvitationSignUp.fromJson(Map<String, dynamic> json) =>
      _$OrganizationInvitationSignUpFromJson(json);

  Map<String, dynamic> toJson() => _$OrganizationInvitationSignUpToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
