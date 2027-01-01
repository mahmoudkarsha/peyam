// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'organization_invitation_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OrganizationInvitationList _$OrganizationInvitationListFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('OrganizationInvitationList', json, ($checkedConvert) {
  $checkKeys(json, requiredKeys: const ['items']);
  final val = OrganizationInvitationList(
    items: $checkedConvert(
      'items',
      (v) => (v as List<dynamic>)
          .map(
            (e) => OrganizationInvitation.fromJson(e as Map<String, dynamic>),
          )
          .toList(),
    ),
    nextCursor: $checkedConvert('nextCursor', (v) => v as String?),
  );
  return val;
});

Map<String, dynamic> _$OrganizationInvitationListToJson(
  OrganizationInvitationList instance,
) => <String, dynamic>{
  'items': instance.items.map((e) => e.toJson()).toList(),
  'nextCursor': ?instance.nextCursor,
};
