// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'account_invitation_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AccountInvitationList _$AccountInvitationListFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('AccountInvitationList', json, ($checkedConvert) {
  $checkKeys(json, requiredKeys: const ['items']);
  final val = AccountInvitationList(
    items: $checkedConvert(
      'items',
      (v) => (v as List<dynamic>)
          .map((e) => AccountInvitation.fromJson(e as Map<String, dynamic>))
          .toList(),
    ),
    nextCursor: $checkedConvert('nextCursor', (v) => v as String?),
  );
  return val;
});

Map<String, dynamic> _$AccountInvitationListToJson(
  AccountInvitationList instance,
) => <String, dynamic>{
  'items': instance.items.map((e) => e.toJson()).toList(),
  'nextCursor': ?instance.nextCursor,
};
