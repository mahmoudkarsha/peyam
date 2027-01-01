// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'customer_organization_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CustomerOrganizationList _$CustomerOrganizationListFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('CustomerOrganizationList', json, ($checkedConvert) {
  $checkKeys(json, requiredKeys: const ['items']);
  final val = CustomerOrganizationList(
    items: $checkedConvert(
      'items',
      (v) => (v as List<dynamic>)
          .map(
            (e) =>
                CustomerOrganizationSummary.fromJson(e as Map<String, dynamic>),
          )
          .toList(),
    ),
    nextCursor: $checkedConvert('nextCursor', (v) => v as String?),
  );
  return val;
});

Map<String, dynamic> _$CustomerOrganizationListToJson(
  CustomerOrganizationList instance,
) => <String, dynamic>{
  'items': instance.items.map((e) => e.toJson()).toList(),
  'nextCursor': ?instance.nextCursor,
};
