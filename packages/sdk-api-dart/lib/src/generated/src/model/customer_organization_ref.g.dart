// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'customer_organization_ref.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CustomerOrganizationRef _$CustomerOrganizationRefFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('CustomerOrganizationRef', json, ($checkedConvert) {
  $checkKeys(json, requiredKeys: const ['id', 'name', 'slug', 'members']);
  final val = CustomerOrganizationRef(
    id: $checkedConvert('id', (v) => v as String),
    name: $checkedConvert('name', (v) => v as String),
    slug: $checkedConvert('slug', (v) => v as String),
    members: $checkedConvert('members', (v) => (v as num).toInt()),
    suspendedAt: $checkedConvert(
      'suspendedAt',
      (v) => v == null ? null : DateTime.parse(v as String),
    ),
  );
  return val;
});

Map<String, dynamic> _$CustomerOrganizationRefToJson(
  CustomerOrganizationRef instance,
) => <String, dynamic>{
  'id': instance.id,
  'name': instance.name,
  'slug': instance.slug,
  'members': instance.members,
  'suspendedAt': ?instance.suspendedAt?.toIso8601String(),
};
