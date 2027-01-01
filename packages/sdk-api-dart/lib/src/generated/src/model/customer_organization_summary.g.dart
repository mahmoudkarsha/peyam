// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'customer_organization_summary.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CustomerOrganizationSummary _$CustomerOrganizationSummaryFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('CustomerOrganizationSummary', json, ($checkedConvert) {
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
  final val = CustomerOrganizationSummary(
    id: $checkedConvert('id', (v) => v as String),
    customerId: $checkedConvert('customerId', (v) => v as String),
    name: $checkedConvert('name', (v) => v as String),
    slug: $checkedConvert('slug', (v) => v as String),
    createdAt: $checkedConvert('createdAt', (v) => DateTime.parse(v as String)),
    members: $checkedConvert('members', (v) => (v as num).toInt()),
    suspendedAt: $checkedConvert(
      'suspendedAt',
      (v) => v == null ? null : DateTime.parse(v as String),
    ),
  );
  return val;
});

Map<String, dynamic> _$CustomerOrganizationSummaryToJson(
  CustomerOrganizationSummary instance,
) => <String, dynamic>{
  'id': instance.id,
  'customerId': instance.customerId,
  'name': instance.name,
  'slug': instance.slug,
  'createdAt': instance.createdAt.toIso8601String(),
  'members': instance.members,
  'suspendedAt': ?instance.suspendedAt?.toIso8601String(),
};
