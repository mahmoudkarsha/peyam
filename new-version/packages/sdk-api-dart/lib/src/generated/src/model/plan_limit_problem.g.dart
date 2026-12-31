// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_limit_problem.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanLimitProblem _$PlanLimitProblemFromJson(Map<String, dynamic> json) =>
    $checkedCreate('PlanLimitProblem', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['type', 'title', 'status', 'code']);
      final val = PlanLimitProblem(
        type: $checkedConvert('type', (v) => v as String),
        title: $checkedConvert('title', (v) => v as String),
        status: $checkedConvert('status', (v) => (v as num).toInt()),
        code: $checkedConvert('code', (v) => v as String),
        detail: $checkedConvert('detail', (v) => v as String?),
        instance: $checkedConvert('instance', (v) => v as String?),
        traceId: $checkedConvert('traceId', (v) => v as String?),
        errors: $checkedConvert(
          'errors',
          (v) => (v as List<dynamic>?)
              ?.map(
                (e) => ProblemErrorsInner.fromJson(e as Map<String, dynamic>),
              )
              .toList(),
        ),
        planLimit: $checkedConvert(
          'planLimit',
          (v) =>
              v == null ? null : PlanLimit.fromJson(v as Map<String, dynamic>),
        ),
      );
      return val;
    });

Map<String, dynamic> _$PlanLimitProblemToJson(PlanLimitProblem instance) =>
    <String, dynamic>{
      'type': instance.type,
      'title': instance.title,
      'status': instance.status,
      'code': instance.code,
      'detail': ?instance.detail,
      'instance': ?instance.instance,
      'traceId': ?instance.traceId,
      'errors': ?instance.errors?.map((e) => e.toJson()).toList(),
      'planLimit': ?instance.planLimit?.toJson(),
    };
