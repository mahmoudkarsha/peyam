// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'job_queue.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

JobQueue _$JobQueueFromJson(Map<String, dynamic> json) =>
    $checkedCreate('JobQueue', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['name', 'failedJobs']);
      final val = JobQueue(
        name: $checkedConvert('name', (v) => v as String),
        failedJobs: $checkedConvert('failedJobs', (v) => (v as num).toInt()),
      );
      return val;
    });

Map<String, dynamic> _$JobQueueToJson(JobQueue instance) => <String, dynamic>{
  'name': instance.name,
  'failedJobs': instance.failedJobs,
};
