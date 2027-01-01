// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'organization_export_record_organization.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OrganizationExportRecordOrganization
_$OrganizationExportRecordOrganizationFromJson(Map<String, dynamic> json) =>
    $checkedCreate('OrganizationExportRecordOrganization', json, (
      $checkedConvert,
    ) {
      $checkKeys(json, requiredKeys: const ['id', 'name', 'exportedAt']);
      final val = OrganizationExportRecordOrganization(
        id: $checkedConvert('id', (v) => v as String),
        name: $checkedConvert('name', (v) => v as String),
        exportedAt: $checkedConvert(
          'exportedAt',
          (v) => DateTime.parse(v as String),
        ),
      );
      return val;
    });

Map<String, dynamic> _$OrganizationExportRecordOrganizationToJson(
  OrganizationExportRecordOrganization instance,
) => <String, dynamic>{
  'id': instance.id,
  'name': instance.name,
  'exportedAt': instance.exportedAt.toIso8601String(),
};
