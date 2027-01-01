//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'registration.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class Registration {
  /// Returns a new [Registration] instance.
  Registration({required this.registrationEnabled, this.invitedEmail});

  /// Anyone may create an account.
  @JsonKey(name: r'registrationEnabled', required: true, includeIfNull: false)
  final bool registrationEnabled;

  /// The address of a valid invitation, which may sign up even while registration is closed. Missing without `inviteToken`, or when the token is unknown, used or expired.
  @JsonKey(name: r'invitedEmail', required: false, includeIfNull: false)
  final String? invitedEmail;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is Registration &&
          other.registrationEnabled == registrationEnabled &&
          other.invitedEmail == invitedEmail;

  @override
  int get hashCode => registrationEnabled.hashCode + invitedEmail.hashCode;

  factory Registration.fromJson(Map<String, dynamic> json) =>
      _$RegistrationFromJson(json);

  Map<String, dynamic> toJson() => _$RegistrationToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
