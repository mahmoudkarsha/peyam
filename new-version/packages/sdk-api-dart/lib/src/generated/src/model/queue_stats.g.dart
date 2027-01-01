// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_stats.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueStats _$QueueStatsFromJson(Map<String, dynamic> json) =>
    $checkedCreate('QueueStats', json, ($checkedConvert) {
      $checkKeys(
        json,
        requiredKeys: const ['name', 'waiting', 'active', 'failed', 'delayed'],
      );
      final val = QueueStats(
        name: $checkedConvert('name', (v) => v as String),
        waiting: $checkedConvert('waiting', (v) => (v as num).toInt()),
        active: $checkedConvert('active', (v) => (v as num).toInt()),
        failed: $checkedConvert('failed', (v) => (v as num).toInt()),
        delayed: $checkedConvert('delayed', (v) => (v as num).toInt()),
      );
      return val;
    });

Map<String, dynamic> _$QueueStatsToJson(QueueStats instance) =>
    <String, dynamic>{
      'name': instance.name,
      'waiting': instance.waiting,
      'active': instance.active,
      'failed': instance.failed,
      'delayed': instance.delayed,
    };
