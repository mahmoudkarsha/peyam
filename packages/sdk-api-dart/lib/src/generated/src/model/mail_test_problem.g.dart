// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'mail_test_problem.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MailTestProblem _$MailTestProblemFromJson(Map<String, dynamic> json) =>
    $checkedCreate('MailTestProblem', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['type', 'title', 'status', 'code']);
      final val = MailTestProblem(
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
        reason: $checkedConvert(
          'reason',
          (v) => $enumDecodeNullable(
            _$MailTestReasonEnumMap,
            v,
            unknownValue: MailTestReason.unknownDefaultOpenApi,
          ),
        ),
      );
      return val;
    });

Map<String, dynamic> _$MailTestProblemToJson(MailTestProblem instance) =>
    <String, dynamic>{
      'type': instance.type,
      'title': instance.title,
      'status': instance.status,
      'code': instance.code,
      'detail': ?instance.detail,
      'instance': ?instance.instance,
      'traceId': ?instance.traceId,
      'errors': ?instance.errors?.map((e) => e.toJson()).toList(),
      'reason': ?_$MailTestReasonEnumMap[instance.reason],
    };

const _$MailTestReasonEnumMap = {
  MailTestReason.HOST_NOT_FOUND: 'HOST_NOT_FOUND',
  MailTestReason.NO_CONNECTION: 'NO_CONNECTION',
  MailTestReason.TIMEOUT: 'TIMEOUT',
  MailTestReason.NO_ENCRYPTION: 'NO_ENCRYPTION',
  MailTestReason.LOGIN_REFUSED: 'LOGIN_REFUSED',
  MailTestReason.SENDER_REFUSED: 'SENDER_REFUSED',
  MailTestReason.REFUSED: 'REFUSED',
  MailTestReason.unknownDefaultOpenApi: 'unknown_default_open_api',
};
