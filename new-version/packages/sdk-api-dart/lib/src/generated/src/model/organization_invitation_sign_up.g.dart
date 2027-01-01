// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'organization_invitation_sign_up.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OrganizationInvitationSignUp _$OrganizationInvitationSignUpFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('OrganizationInvitationSignUp', json, ($checkedConvert) {
  $checkKeys(json, requiredKeys: const ['token', 'name', 'password']);
  final val = OrganizationInvitationSignUp(
    token: $checkedConvert('token', (v) => v as String),
    name: $checkedConvert('name', (v) => v as String),
    password: $checkedConvert('password', (v) => v as String),
    locale: $checkedConvert('locale', (v) => v),
  );
  return val;
});

Map<String, dynamic> _$OrganizationInvitationSignUpToJson(
  OrganizationInvitationSignUp instance,
) => <String, dynamic>{
  'token': instance.token,
  'name': instance.name,
  'password': instance.password,
  'locale': ?instance.locale,
};
