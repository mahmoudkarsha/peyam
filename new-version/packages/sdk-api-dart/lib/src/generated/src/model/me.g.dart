// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'me.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Me _$MeFromJson(Map<String, dynamic> json) => $checkedCreate('Me', json, (
  $checkedConvert,
) {
  $checkKeys(
    json,
    requiredKeys: const [
      'user',
      'organizations',
      'superAdmin',
      'twoFactorEnabled',
    ],
  );
  final val = Me(
    user: $checkedConvert(
      'user',
      (v) => MeUser.fromJson(v as Map<String, dynamic>),
    ),
    organizations: $checkedConvert(
      'organizations',
      (v) => (v as List<dynamic>)
          .map((e) => MeOrganizationsInner.fromJson(e as Map<String, dynamic>))
          .toList(),
    ),
    activeOrganizationId: $checkedConvert(
      'activeOrganizationId',
      (v) => v as String?,
    ),
    createsGroups: $checkedConvert('createsGroups', (v) => v as bool?),
    superAdmin: $checkedConvert('superAdmin', (v) => v as bool),
    twoFactorEnabled: $checkedConvert('twoFactorEnabled', (v) => v as bool),
  );
  return val;
});

Map<String, dynamic> _$MeToJson(Me instance) => <String, dynamic>{
  'user': instance.user.toJson(),
  'organizations': instance.organizations.map((e) => e.toJson()).toList(),
  'activeOrganizationId': ?instance.activeOrganizationId,
  'createsGroups': ?instance.createsGroups,
  'superAdmin': instance.superAdmin,
  'twoFactorEnabled': instance.twoFactorEnabled,
};
