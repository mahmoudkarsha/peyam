// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'me_organizations_inner.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MeOrganizationsInner _$MeOrganizationsInnerFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('MeOrganizationsInner', json, ($checkedConvert) {
  $checkKeys(json, requiredKeys: const ['id', 'name', 'slug', 'role']);
  final val = MeOrganizationsInner(
    id: $checkedConvert('id', (v) => v as String),
    name: $checkedConvert('name', (v) => v as String),
    slug: $checkedConvert('slug', (v) => v as String),
    role: $checkedConvert(
      'role',
      (v) => $enumDecode(
        _$OrganizationRoleEnumMap,
        v,
        unknownValue: OrganizationRole.unknownDefaultOpenApi,
      ),
    ),
  );
  return val;
});

Map<String, dynamic> _$MeOrganizationsInnerToJson(
  MeOrganizationsInner instance,
) => <String, dynamic>{
  'id': instance.id,
  'name': instance.name,
  'slug': instance.slug,
  'role': _$OrganizationRoleEnumMap[instance.role]!,
};

const _$OrganizationRoleEnumMap = {
  OrganizationRole.OWNER: 'OWNER',
  OrganizationRole.ADMIN: 'ADMIN',
  OrganizationRole.MEMBER: 'MEMBER',
  OrganizationRole.unknownDefaultOpenApi: 'unknown_default_open_api',
};
