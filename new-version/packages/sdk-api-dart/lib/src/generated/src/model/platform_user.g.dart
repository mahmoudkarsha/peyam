// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'platform_user.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlatformUser _$PlatformUserFromJson(Map<String, dynamic> json) =>
    $checkedCreate('PlatformUser', json, ($checkedConvert) {
      $checkKeys(
        json,
        requiredKeys: const [
          'id',
          'name',
          'email',
          'emailVerified',
          'role',
          'banned',
          'twoFactorEnabled',
          'createdAt',
        ],
      );
      final val = PlatformUser(
        id: $checkedConvert('id', (v) => v as String),
        name: $checkedConvert('name', (v) => v as String),
        email: $checkedConvert('email', (v) => v as String),
        emailVerified: $checkedConvert('emailVerified', (v) => v as bool),
        role: $checkedConvert(
          'role',
          (v) => $enumDecode(
            _$PlatformUserRoleEnumEnumMap,
            v,
            unknownValue: PlatformUserRoleEnum.unknownDefaultOpenApi,
          ),
        ),
        banned: $checkedConvert('banned', (v) => v as bool),
        banReason: $checkedConvert('banReason', (v) => v as String?),
        banExpiresAt: $checkedConvert(
          'banExpiresAt',
          (v) => v == null ? null : DateTime.parse(v as String),
        ),
        twoFactorEnabled: $checkedConvert('twoFactorEnabled', (v) => v as bool),
        createdAt: $checkedConvert(
          'createdAt',
          (v) => DateTime.parse(v as String),
        ),
      );
      return val;
    });

Map<String, dynamic> _$PlatformUserToJson(PlatformUser instance) =>
    <String, dynamic>{
      'id': instance.id,
      'name': instance.name,
      'email': instance.email,
      'emailVerified': instance.emailVerified,
      'role': _$PlatformUserRoleEnumEnumMap[instance.role]!,
      'banned': instance.banned,
      'banReason': ?instance.banReason,
      'banExpiresAt': ?instance.banExpiresAt?.toIso8601String(),
      'twoFactorEnabled': instance.twoFactorEnabled,
      'createdAt': instance.createdAt.toIso8601String(),
    };

const _$PlatformUserRoleEnumEnumMap = {
  PlatformUserRoleEnum.USER: 'USER',
  PlatformUserRoleEnum.SUPER_ADMIN: 'SUPER_ADMIN',
  PlatformUserRoleEnum.unknownDefaultOpenApi: 'unknown_default_open_api',
};
