// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'new_organization.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NewOrganization _$NewOrganizationFromJson(Map<String, dynamic> json) =>
    $checkedCreate('NewOrganization', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['name', 'slug']);
      final val = NewOrganization(
        name: $checkedConvert('name', (v) => v as String),
        slug: $checkedConvert('slug', (v) => v as String),
      );
      return val;
    });

Map<String, dynamic> _$NewOrganizationToJson(NewOrganization instance) =>
    <String, dynamic>{'name': instance.name, 'slug': instance.slug};
