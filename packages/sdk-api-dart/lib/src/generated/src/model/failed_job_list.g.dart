// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'failed_job_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FailedJobList _$FailedJobListFromJson(Map<String, dynamic> json) =>
    $checkedCreate('FailedJobList', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['items']);
      final val = FailedJobList(
        items: $checkedConvert(
          'items',
          (v) => (v as List<dynamic>)
              .map((e) => FailedJob.fromJson(e as Map<String, dynamic>))
              .toList(),
        ),
        nextCursor: $checkedConvert('nextCursor', (v) => v as String?),
      );
      return val;
    });

Map<String, dynamic> _$FailedJobListToJson(FailedJobList instance) =>
    <String, dynamic>{
      'items': instance.items.map((e) => e.toJson()).toList(),
      'nextCursor': ?instance.nextCursor,
    };
