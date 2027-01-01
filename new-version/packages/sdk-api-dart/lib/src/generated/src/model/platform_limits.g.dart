// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'platform_limits.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlatformLimits _$PlatformLimitsFromJson(Map<String, dynamic> json) =>
    $checkedCreate('PlatformLimits', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['addressRequestsPerMinute']);
      final val = PlatformLimits(
        addressRequestsPerMinute: $checkedConvert(
          'addressRequestsPerMinute',
          (v) => PlatformLimit.fromJson(v as Map<String, dynamic>),
        ),
      );
      return val;
    });

Map<String, dynamic> _$PlatformLimitsToJson(PlatformLimits instance) =>
    <String, dynamic>{
      'addressRequestsPerMinute': instance.addressRequestsPerMinute.toJson(),
    };
