// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'created_account_invitation.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CreatedAccountInvitation _$CreatedAccountInvitationFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('CreatedAccountInvitation', json, ($checkedConvert) {
  $checkKeys(
    json,
    requiredKeys: const [
      'id',
      'email',
      'locale',
      'status',
      'expiresAt',
      'createdAt',
      'link',
    ],
  );
  final val = CreatedAccountInvitation(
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
          : CreatedAccountInvitationInvitedBy.fromJson(
              v as Map<String, dynamic>,
            ),
    ),
    expiresAt: $checkedConvert('expiresAt', (v) => DateTime.parse(v as String)),
    acceptedAt: $checkedConvert(
      'acceptedAt',
      (v) => v == null ? null : DateTime.parse(v as String),
    ),
    createdAt: $checkedConvert('createdAt', (v) => DateTime.parse(v as String)),
    link: $checkedConvert('link', (v) => v as String),
  );
  return val;
});

Map<String, dynamic> _$CreatedAccountInvitationToJson(
  CreatedAccountInvitation instance,
) => <String, dynamic>{
  'id': instance.id,
  'email': instance.email,
  'locale': instance.locale,
  'status': _$AccountInvitationStatusEnumMap[instance.status]!,
  'invitedBy': ?instance.invitedBy?.toJson(),
  'expiresAt': instance.expiresAt.toIso8601String(),
  'acceptedAt': ?instance.acceptedAt?.toIso8601String(),
  'createdAt': instance.createdAt.toIso8601String(),
  'link': instance.link,
};

const _$AccountInvitationStatusEnumMap = {
  AccountInvitationStatus.PENDING: 'PENDING',
  AccountInvitationStatus.ACCEPTED: 'ACCEPTED',
  AccountInvitationStatus.EXPIRED: 'EXPIRED',
  AccountInvitationStatus.REVOKED: 'REVOKED',
  AccountInvitationStatus.unknownDefaultOpenApi: 'unknown_default_open_api',
};
