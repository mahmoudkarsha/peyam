// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'account_invitation.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AccountInvitation _$AccountInvitationFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('AccountInvitation', json, ($checkedConvert) {
  $checkKeys(
    json,
    requiredKeys: const [
      'id',
      'email',
      'locale',
      'status',
      'expiresAt',
      'createdAt',
    ],
  );
  final val = AccountInvitation(
    id: $checkedConvert('id', (v) => v as String),
    email: $checkedConvert('email', (v) => v as String),
    locale: $checkedConvert('locale', (v) => v),
    status: $checkedConvert(
      'status',
      (v) => $enumDecode(
        _$AccountInvitationStatusEnumMap,
        v,
        unknownValue: AccountInvitationStatus.unknownDefaultOpenApi,
      ),
    ),
    invitedBy: $checkedConvert(
      'invitedBy',
      (v) => v == null
          ? null
          : AccountInvitationInvitedBy.fromJson(v as Map<String, dynamic>),
    ),
    expiresAt: $checkedConvert('expiresAt', (v) => DateTime.parse(v as String)),
    acceptedAt: $checkedConvert(
      'acceptedAt',
      (v) => v == null ? null : DateTime.parse(v as String),
    ),
    createdAt: $checkedConvert('createdAt', (v) => DateTime.parse(v as String)),
  );
  return val;
});

Map<String, dynamic> _$AccountInvitationToJson(AccountInvitation instance) =>
    <String, dynamic>{
      'id': instance.id,
      'email': instance.email,
      'locale': instance.locale,
      'status': _$AccountInvitationStatusEnumMap[instance.status]!,
      'invitedBy': ?instance.invitedBy?.toJson(),
      'expiresAt': instance.expiresAt.toIso8601String(),
      'acceptedAt': ?instance.acceptedAt?.toIso8601String(),
      'createdAt': instance.createdAt.toIso8601String(),
    };

const _$AccountInvitationStatusEnumMap = {
  AccountInvitationStatus.PENDING: 'PENDING',
  AccountInvitationStatus.ACCEPTED: 'ACCEPTED',
  AccountInvitationStatus.EXPIRED: 'EXPIRED',
  AccountInvitationStatus.REVOKED: 'REVOKED',
  AccountInvitationStatus.unknownDefaultOpenApi: 'unknown_default_open_api',
};
