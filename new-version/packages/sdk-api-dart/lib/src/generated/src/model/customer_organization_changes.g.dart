// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'customer_organization_changes.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CustomerOrganizationChanges _$CustomerOrganizationChangesFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('CustomerOrganizationChanges', json, ($checkedConvert) {
  $checkKeys(json, requiredKeys: const ['name']);
  final val = CustomerOrganizationChanges(
    name: $checkedConvert('name', (v) => v as String),
  );
  return val;
});

Map<String, dynamic> _$CustomerOrganizationChangesToJson(
  CustomerOrganizationChanges instance,
) => <String, dynamic>{'name': instance.name};
