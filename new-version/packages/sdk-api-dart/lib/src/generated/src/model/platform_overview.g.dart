// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'platform_overview.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlatformOverview _$PlatformOverviewFromJson(Map<String, dynamic> json) =>
    $checkedCreate('PlatformOverview', json, ($checkedConvert) {
      $checkKeys(
        json,
        requiredKeys: const ['organizations', 'users', 'redis', 'queues'],
      );
      final val = PlatformOverview(
        organizations: $checkedConvert(
          'organizations',
          (v) => (v as num).toInt(),
        ),
        users: $checkedConvert('users', (v) => (v as num).toInt()),
        redis: $checkedConvert(
          'redis',
          (v) => $enumDecode(
            _$PlatformOverviewRedisEnumEnumMap,
            v,
            unknownValue: PlatformOverviewRedisEnum.unknownDefaultOpenApi,
          ),
        ),
        queues: $checkedConvert(
          'queues',
          (v) => (v as List<dynamic>)
              .map((e) => QueueStats.fromJson(e as Map<String, dynamic>))
              .toList(),
        ),
      );
      return val;
    });

Map<String, dynamic> _$PlatformOverviewToJson(PlatformOverview instance) =>
    <String, dynamic>{
      'organizations': instance.organizations,
      'users': instance.users,
      'redis': _$PlatformOverviewRedisEnumEnumMap[instance.redis]!,
      'queues': instance.queues.map((e) => e.toJson()).toList(),
    };

const _$PlatformOverviewRedisEnumEnumMap = {
  PlatformOverviewRedisEnum.UP: 'UP',
  PlatformOverviewRedisEnum.DOWN: 'DOWN',
  PlatformOverviewRedisEnum.unknownDefaultOpenApi: 'unknown_default_open_api',
};
