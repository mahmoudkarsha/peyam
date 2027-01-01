// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'customer_owner.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CustomerOwner _$CustomerOwnerFromJson(Map<String, dynamic> json) =>
    $checkedCreate('CustomerOwner', json, ($checkedConvert) {
      $checkKeys(
        json,
        requiredKeys: const ['userId', 'name', 'email', 'status'],
      );
      final val = CustomerOwner(
        userId: $checkedConvert('userId', (v) => v as String),
        name: $checkedConvert('name', (v) => v as String),
        email: $checkedConvert('email', (v) => v as String),
        status: $checkedConvert(
          'status',
          (v) => $enumDecode(
            _$CustomerOwnerStatusEnumEnumMap,
            v,
            unknownValue: CustomerOwnerStatusEnum.unknownDefaultOpenApi,
          ),
        ),
      );
      return val;
    });

Map<String, dynamic> _$CustomerOwnerToJson(CustomerOwner instance) =>
    <String, dynamic>{
      'userId': instance.userId,
      'name': instance.name,
      'email': instance.email,
      'status': _$CustomerOwnerStatusEnumEnumMap[instance.status]!,
    };

const _$CustomerOwnerStatusEnumEnumMap = {
  CustomerOwnerStatusEnum.INVITED: 'INVITED',
  CustomerOwnerStatusEnum.PASSWORD_CHANGE_REQUIRED: 'PASSWORD_CHANGE_REQUIRED',
  CustomerOwnerStatusEnum.ACTIVE: 'ACTIVE',
  CustomerOwnerStatusEnum.unknownDefaultOpenApi: 'unknown_default_open_api',
};
