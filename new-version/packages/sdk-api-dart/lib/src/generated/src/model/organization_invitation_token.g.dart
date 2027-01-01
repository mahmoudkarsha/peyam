// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'organization_invitation_token.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OrganizationInvitationToken _$OrganizationInvitationTokenFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('OrganizationInvitationToken', json, ($checkedConvert) {
  $checkKeys(json, requiredKeys: const ['token']);
  final val = OrganizationInvitationToken(
    token: $checkedConvert('token', (v) => v as String),
  );
  return val;
});

Map<String, dynamic> _$OrganizationInvitationTokenToJson(
  OrganizationInvitationToken instance,
) => <String, dynamic>{'token': instance.token};
