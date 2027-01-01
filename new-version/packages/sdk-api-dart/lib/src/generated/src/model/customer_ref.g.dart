// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'customer_ref.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CustomerRef _$CustomerRefFromJson(Map<String, dynamic> json) =>
    $checkedCreate('CustomerRef', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['id', 'name']);
      final val = CustomerRef(
        id: $checkedConvert('id', (v) => v as String),
        name: $checkedConvert('name', (v) => v as String),
      );
      return val;
    });

Map<String, dynamic> _$CustomerRefToJson(CustomerRef instance) =>
    <String, dynamic>{'id': instance.id, 'name': instance.name};
