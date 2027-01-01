// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_limits.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanLimits _$PlanLimitsFromJson(Map<String, dynamic> json) =>
    $checkedCreate('PlanLimits', json, ($checkedConvert) {
      $checkKeys(
        json,
        requiredKeys: const ['members', 'storageBytes', 'recording'],
      );
      final val = PlanLimits(
        members: $checkedConvert('members', (v) => (v as num?)?.toInt()),
        storageBytes: $checkedConvert(
          'storageBytes',
          (v) => (v as num?)?.toInt(),
        ),
        recording: $checkedConvert('recording', (v) => v as bool),
      );
      return val;
    });

Map<String, dynamic> _$PlanLimitsToJson(PlanLimits instance) =>
    <String, dynamic>{
      'members': instance.members,
      'storageBytes': instance.storageBytes,
      'recording': instance.recording,
    };
