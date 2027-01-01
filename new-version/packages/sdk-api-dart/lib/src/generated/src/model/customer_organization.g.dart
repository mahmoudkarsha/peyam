// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'customer_organization.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CustomerOrganization _$CustomerOrganizationFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('CustomerOrganization', json, ($checkedConvert) {
  $checkKeys(
    json,
    requiredKeys: const [
      'id',
      'customerId',
      'name',
      'slug',
      'createdAt',
      'members',
    ],
  );
  final val = CustomerOrganization(
    id: $checkedConvert('id', (v) => v as String),
    customerId: $checkedConvert('customerId', (v) => v as String),
    name: $checkedConvert('name', (v) => v as String),
    slug: $checkedConvert('slug', (v) => v as String),
    createdAt: $checkedConvert('createdAt', (v) => DateTime.parse(v as String)),
    suspendedAt: $checkedConvert(
      'suspendedAt',
      (v) => v == null ? null : DateTime.parse(v as String),
    ),
    suspendedReason: $checkedConvert('suspendedReason', (v) => v as String?),
    members: $checkedConvert(
      'members',
      (v) => (v as List<dynamic>)
          .map((e) => OrganizationMember.fromJson(e as Map<String, dynamic>))
          .toList(),
    ),
  );
  return val;
});

Map<String, dynamic> _$CustomerOrganizationToJson(
  CustomerOrganization instance,
) => <String, dynamic>{
  'id': instance.id,
  'customerId': instance.customerId,
  'name': instance.name,
  'slug': instance.slug,
  'createdAt': instance.createdAt.toIso8601String(),
  'suspendedAt': ?instance.suspendedAt?.toIso8601String(),
  'suspendedReason': ?instance.suspendedReason,
  'members': instance.members.map((e) => e.toJson()).toList(),
};
