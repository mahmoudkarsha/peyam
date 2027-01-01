// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'failed_job.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FailedJob _$FailedJobFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('FailedJob', json, ($checkedConvert) {
  $checkKeys(
    json,
    requiredKeys: const ['id', 'queue', 'name', 'attemptsMade', 'createdAt'],
  );
  final val = FailedJob(
    id: $checkedConvert('id', (v) => v as String),
    queue: $checkedConvert('queue', (v) => v as String),
    name: $checkedConvert('name', (v) => v as String),
    organizationId: $checkedConvert('organizationId', (v) => v as String?),
    errorCode: $checkedConvert('errorCode', (v) => v as String?),
    attemptsMade: $checkedConvert('attemptsMade', (v) => (v as num).toInt()),
    createdAt: $checkedConvert('createdAt', (v) => DateTime.parse(v as String)),
    finishedAt: $checkedConvert(
      'finishedAt',
      (v) => v == null ? null : DateTime.parse(v as String),
    ),
  );
  return val;
});

Map<String, dynamic> _$FailedJobToJson(FailedJob instance) => <String, dynamic>{
  'id': instance.id,
  'queue': instance.queue,
  'name': instance.name,
  'organizationId': ?instance.organizationId,
  'errorCode': ?instance.errorCode,
  'attemptsMade': instance.attemptsMade,
  'createdAt': instance.createdAt.toIso8601String(),
  'finishedAt': ?instance.finishedAt?.toIso8601String(),
};
