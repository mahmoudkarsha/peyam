// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'new_account_invitation.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NewAccountInvitation _$NewAccountInvitationFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('NewAccountInvitation', json, ($checkedConvert) {
  $checkKeys(json, requiredKeys: const ['email']);
  final val = NewAccountInvitation(
    email: $checkedConvert('email', (v) => v as String),
    locale: $checkedConvert('locale', (v) => v),
    expiresInDays: $checkedConvert(
      'expiresInDays',
      (v) => (v as num?)?.toInt() ?? 7,
    ),
  );
  return val;
});

Map<String, dynamic> _$NewAccountInvitationToJson(
  NewAccountInvitation instance,
) => <String, dynamic>{
  'email': instance.email,
  'locale': ?instance.locale,
  'expiresInDays': ?instance.expiresInDays,
};
