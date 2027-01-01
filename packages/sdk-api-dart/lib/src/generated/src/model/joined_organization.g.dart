// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'joined_organization.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

JoinedOrganization _$JoinedOrganizationFromJson(Map<String, dynamic> json) =>
    $checkedCreate('JoinedOrganization', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['id', 'name']);
      final val = JoinedOrganization(
        id: $checkedConvert('id', (v) => v as String),
        name: $checkedConvert('name', (v) => v as String),
      );
      return val;
    });

Map<String, dynamic> _$JoinedOrganizationToJson(JoinedOrganization instance) =>
    <String, dynamic>{'id': instance.id, 'name': instance.name};
