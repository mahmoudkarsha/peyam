// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'extra_limits.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ExtraLimits _$ExtraLimitsFromJson(Map<String, dynamic> json) =>
    $checkedCreate('ExtraLimits', json, ($checkedConvert) {
      final val = ExtraLimits(
        members: $checkedConvert('members', (v) => (v as num?)?.toInt()),
        storageBytes: $checkedConvert(
          'storageBytes',
          (v) => (v as num?)?.toInt(),
        ),
        recording: $checkedConvert('recording', (v) => v as bool?),
      );
      return val;
    });

Map<String, dynamic> _$ExtraLimitsToJson(ExtraLimits instance) =>
    <String, dynamic>{
      'members': ?instance.members,
      'storageBytes': ?instance.storageBytes,
      'recording': ?instance.recording,
    };
