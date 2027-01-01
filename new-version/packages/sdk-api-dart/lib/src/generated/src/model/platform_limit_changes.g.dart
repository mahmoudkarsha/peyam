// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'platform_limit_changes.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlatformLimitChanges _$PlatformLimitChangesFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('PlatformLimitChanges', json, ($checkedConvert) {
  final val = PlatformLimitChanges(
    addressRequestsPerMinute: $checkedConvert(
      'addressRequestsPerMinute',
      (v) => (v as num?)?.toInt(),
    ),
  );
  return val;
});

Map<String, dynamic> _$PlatformLimitChangesToJson(
  PlatformLimitChanges instance,
) => <String, dynamic>{
  'addressRequestsPerMinute': ?instance.addressRequestsPerMinute,
};
