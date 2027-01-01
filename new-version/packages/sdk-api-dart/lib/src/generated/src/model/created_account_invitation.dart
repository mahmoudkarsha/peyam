//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/account_invitation_status.dart';
import 'package:sdk_api/src/generated/src/model/created_account_invitation_invited_by.dart';
import 'package:json_annotation/json_annotation.dart';

part 'created_account_invitation.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class CreatedAccountInvitation {
  /// Returns a new [CreatedAccountInvitation] instance.
  CreatedAccountInvitation({
    required this.id,

    required this.email,

    required this.locale,

    required this.status,

    this.invitedBy,

    required this.expiresAt,

    this.acceptedAt,

    required this.createdAt,

    required this.link,
  });

  @JsonKey(name: r'id', required: true, includeIfNull: false)
  final String id;

  @JsonKey(name: r'email', required: true, includeIfNull: false)
  final String email;

  /// A language of the apps and the emails, as ISO 639 writes it: Kurdish, Arabic, Turkish and English.
  @JsonKey(name: r'locale', required: true, includeIfNull: true)
  final Object? locale;

  @JsonKey(
    name: r'status',
    required: true,
    includeIfNull: false,
    unknownEnumValue: AccountInvitationStatus.unknownDefaultOpenApi,
  )
  final AccountInvitationStatus status;

  @JsonKey(name: r'invitedBy', required: false, includeIfNull: false)
  final CreatedAccountInvitationInvitedBy? invitedBy;

  @JsonKey(name: r'expiresAt', required: true, includeIfNull: false)
  final DateTime expiresAt;

  @JsonKey(name: r'acceptedAt', required: false, includeIfNull: false)
  final DateTime? acceptedAt;

  @JsonKey(name: r'createdAt', required: true, includeIfNull: false)
  final DateTime createdAt;

  /// The sign-up link that was emailed. It can't be shown again.
  @JsonKey(name: r'link', required: true, includeIfNull: false)
  final String link;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is CreatedAccountInvitation &&
          other.id == id &&
          other.email == email &&
          other.locale == locale &&
          other.status == status &&
          other.invitedBy == invitedBy &&
          other.expiresAt == expiresAt &&
          other.acceptedAt == acceptedAt &&
          other.createdAt == createdAt &&
          other.link == link;

  @override
  int get hashCode =>
      id.hashCode +
      email.hashCode +
      (locale == null ? 0 : locale.hashCode) +
      status.hashCode +
      invitedBy.hashCode +
      expiresAt.hashCode +
      acceptedAt.hashCode +
      createdAt.hashCode +
      link.hashCode;

  factory CreatedAccountInvitation.fromJson(Map<String, dynamic> json) =>
      _$CreatedAccountInvitationFromJson(json);

  Map<String, dynamic> toJson() => _$CreatedAccountInvitationToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
