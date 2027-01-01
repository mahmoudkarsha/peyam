// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'created_account_invitation_invited_by.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CreatedAccountInvitationInvitedBy _$CreatedAccountInvitationInvitedByFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('CreatedAccountInvitationInvitedBy', json, (
  $checkedConvert,
) {
  $checkKeys(json, requiredKeys: const ['id', 'name']);
  final val = CreatedAccountInvitationInvitedBy(
    id: $checkedConvert('id', (v) => v as String),
    name: $checkedConvert('name', (v) => v as String),
  );
  return val;
});

Map<String, dynamic> _$CreatedAccountInvitationInvitedByToJson(
  CreatedAccountInvitationInvitedBy instance,
) => <String, dynamic>{'id': instance.id, 'name': instance.name};
