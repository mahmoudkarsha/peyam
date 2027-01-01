// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'account_invitation_invited_by.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AccountInvitationInvitedBy _$AccountInvitationInvitedByFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('AccountInvitationInvitedBy', json, ($checkedConvert) {
  $checkKeys(json, requiredKeys: const ['id', 'name']);
  final val = AccountInvitationInvitedBy(
    id: $checkedConvert('id', (v) => v as String),
    name: $checkedConvert('name', (v) => v as String),
  );
  return val;
});

Map<String, dynamic> _$AccountInvitationInvitedByToJson(
  AccountInvitationInvitedBy instance,
) => <String, dynamic>{'id': instance.id, 'name': instance.name};
