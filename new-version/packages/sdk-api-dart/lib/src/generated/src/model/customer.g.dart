// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'customer.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Customer _$CustomerFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('Customer', json, ($checkedConvert) {
  $checkKeys(
    json,
    requiredKeys: const [
      'id',
      'name',
      'maxOrganizations',
      'organizationCount',
      'switches',
      'organizations',
      'createdAt',
    ],
  );
  final val = Customer(
    id: $checkedConvert('id', (v) => v as String),
    name: $checkedConvert('name', (v) => v as String),
    maxOrganizations: $checkedConvert(
      'maxOrganizations',
      (v) => (v as num).toInt(),
    ),
    organizationCount: $checkedConvert(
      'organizationCount',
      (v) => (v as num).toInt(),
    ),
    switches: $checkedConvert(
      'switches',
      (v) => CustomerSwitches.fromJson(v as Map<String, dynamic>),
    ),
    owner: $checkedConvert(
      'owner',
      (v) =>
          v == null ? null : CustomerOwner.fromJson(v as Map<String, dynamic>),
    ),
    organizations: $checkedConvert(
      'organizations',
      (v) => (v as List<dynamic>)
          .map(
            (e) => CustomerOrganizationRef.fromJson(e as Map<String, dynamic>),
          )
          .toList(),
    ),
    createdAt: $checkedConvert('createdAt', (v) => DateTime.parse(v as String)),
    deletedAt: $checkedConvert(
      'deletedAt',
      (v) => v == null ? null : DateTime.parse(v as String),
    ),
    erasedFrom: $checkedConvert(
      'erasedFrom',
      (v) => v == null ? null : DateTime.parse(v as String),
    ),
  );
  return val;
});

Map<String, dynamic> _$CustomerToJson(Customer instance) => <String, dynamic>{
  'id': instance.id,
  'name': instance.name,
  'maxOrganizations': instance.maxOrganizations,
  'organizationCount': instance.organizationCount,
  'switches': instance.switches.toJson(),
  'owner': ?instance.owner?.toJson(),
  'organizations': instance.organizations.map((e) => e.toJson()).toList(),
  'createdAt': instance.createdAt.toIso8601String(),
  'deletedAt': ?instance.deletedAt?.toIso8601String(),
  'erasedFrom': ?instance.erasedFrom?.toIso8601String(),
};
