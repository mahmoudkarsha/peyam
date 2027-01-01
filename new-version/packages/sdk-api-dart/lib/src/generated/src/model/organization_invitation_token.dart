//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'organization_invitation_token.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class OrganizationInvitationToken {
  /// Returns a new [OrganizationInvitationToken] instance.
  OrganizationInvitationToken({required this.token});

  /// The last part of the link in the email.
  @JsonKey(name: r'token', required: true, includeIfNull: false)
  final String token;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is OrganizationInvitationToken && other.token == token;

  @override
  int get hashCode => token.hashCode;

  factory OrganizationInvitationToken.fromJson(Map<String, dynamic> json) =>
      _$OrganizationInvitationTokenFromJson(json);

  Map<String, dynamic> toJson() => _$OrganizationInvitationTokenToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
