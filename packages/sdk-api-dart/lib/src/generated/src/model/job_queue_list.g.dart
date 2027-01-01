// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'job_queue_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

JobQueueList _$JobQueueListFromJson(Map<String, dynamic> json) =>
    $checkedCreate('JobQueueList', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['items']);
      final val = JobQueueList(
        items: $checkedConvert(
          'items',
          (v) => (v as List<dynamic>)
              .map((e) => JobQueue.fromJson(e as Map<String, dynamic>))
              .toList(),
        ),
      );
      return val;
    });

Map<String, dynamic> _$JobQueueListToJson(JobQueueList instance) =>
    <String, dynamic>{'items': instance.items.map((e) => e.toJson()).toList()};
