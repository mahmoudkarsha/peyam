//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'new_account_invitation.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class NewAccountInvitation {
  /// Returns a new [NewAccountInvitation] instance.
  NewAccountInvitation({
    required this.email,

    this.locale,

    this.expiresInDays = 7,
  });

  @JsonKey(name: r'email', required: true, includeIfNull: false)
  final String email;

  /// The language of the email. Missing means the one that the request names in `Accept-Language`, else `en`.
  @JsonKey(name: r'locale', required: false, includeIfNull: false)
  final Object? locale;

  /// Days until the link stops working.
  // minimum: 1
  // maximum: 90
  @JsonKey(
    defaultValue: 7,
    name: r'expiresInDays',
    required: false,
    includeIfNull: false,
  )
  final int? expiresInDays;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is NewAccountInvitation &&
          other.email == email &&
          other.locale == locale &&
          other.expiresInDays == expiresInDays;

  @override
  int get hashCode =>
      email.hashCode +
      (locale == null ? 0 : locale.hashCode) +
      expiresInDays.hashCode;

  factory NewAccountInvitation.fromJson(Map<String, dynamic> json) =>
      _$NewAccountInvitationFromJson(json);

  Map<String, dynamic> toJson() => _$NewAccountInvitationToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
