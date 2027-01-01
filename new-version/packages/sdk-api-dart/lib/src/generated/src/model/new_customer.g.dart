// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'new_customer.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NewCustomer _$NewCustomerFromJson(Map<String, dynamic> json) => $checkedCreate(
  'NewCustomer',
  json,
  ($checkedConvert) {
    $checkKeys(
      json,
      requiredKeys: const [
        'name',
        'organizationName',
        'organizationSlug',
        'ownerName',
        'ownerEmail',
        'access',
      ],
    );
    final val = NewCustomer(
      name: $checkedConvert('name', (v) => v as String),
      organizationName: $checkedConvert('organizationName', (v) => v as String),
      organizationSlug: $checkedConvert('organizationSlug', (v) => v as String),
      ownerName: $checkedConvert('ownerName', (v) => v as String),
      ownerEmail: $checkedConvert('ownerEmail', (v) => v as String),
      ownerLocale: $checkedConvert('ownerLocale', (v) => v),
      access: $checkedConvert(
        'access',
        (v) => $enumDecode(
          _$NewCustomerAccessEnumEnumMap,
          v,
          unknownValue: NewCustomerAccessEnum.unknownDefaultOpenApi,
        ),
      ),
      temporaryPassword: $checkedConvert(
        'temporaryPassword',
        (v) => v as String?,
      ),
      maxOrganizations: $checkedConvert(
        'maxOrganizations',
        (v) => (v as num?)?.toInt() ?? 1,
      ),
      planId: $checkedConvert('planId', (v) => v as String?),
      paidUntil: $checkedConvert(
        'paidUntil',
        (v) => v == null ? null : DateTime.parse(v as String),
      ),
    );
    return val;
  },
);

Map<String, dynamic> _$NewCustomerToJson(NewCustomer instance) =>
    <String, dynamic>{
      'name': instance.name,
      'organizationName': instance.organizationName,
      'organizationSlug': instance.organizationSlug,
      'ownerName': instance.ownerName,
      'ownerEmail': instance.ownerEmail,
      'ownerLocale': ?instance.ownerLocale,
      'access': _$NewCustomerAccessEnumEnumMap[instance.access]!,
      'temporaryPassword': ?instance.temporaryPassword,
      'maxOrganizations': ?instance.maxOrganizations,
      'planId': ?instance.planId,
      'paidUntil': ?instance.paidUntil?.toIso8601String(),
    };

const _$NewCustomerAccessEnumEnumMap = {
  NewCustomerAccessEnum.INVITATION: 'INVITATION',
  NewCustomerAccessEnum.PASSWORD: 'PASSWORD',
  NewCustomerAccessEnum.unknownDefaultOpenApi: 'unknown_default_open_api',
};
