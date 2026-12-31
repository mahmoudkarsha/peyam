//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/problem_errors_inner.dart';
import 'package:sdk_api/src/generated/src/model/plan_limit.dart';
import 'package:json_annotation/json_annotation.dart';

part 'plan_limit_problem.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class PlanLimitProblem {
  /// Returns a new [PlanLimitProblem] instance.
  PlanLimitProblem({
    required this.type,

    required this.title,

    required this.status,

    required this.code,

    this.detail,

    this.instance,

    this.traceId,

    this.errors,

    this.planLimit,
  });

  @JsonKey(name: r'type', required: true, includeIfNull: false)
  final String type;

  @JsonKey(name: r'title', required: true, includeIfNull: false)
  final String title;

  @JsonKey(name: r'status', required: true, includeIfNull: false)
  final int status;

  @JsonKey(name: r'code', required: true, includeIfNull: false)
  final String code;

  /// For developers. Never shown to users.
  @JsonKey(name: r'detail', required: false, includeIfNull: false)
  final String? detail;

  @JsonKey(name: r'instance', required: false, includeIfNull: false)
  final String? instance;

  /// Only with 5xx.
  @JsonKey(name: r'traceId', required: false, includeIfNull: false)
  final String? traceId;

  /// Only with `VALIDATION_FAILED`, one for each wrong field.
  @JsonKey(name: r'errors', required: false, includeIfNull: false)
  final List<ProblemErrorsInner>? errors;

  /// Only with `PLAN_LIMIT_REACHED`.
  @JsonKey(name: r'planLimit', required: false, includeIfNull: false)
  final PlanLimit? planLimit;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is PlanLimitProblem &&
          other.type == type &&
          other.title == title &&
          other.status == status &&
          other.code == code &&
          other.detail == detail &&
          other.instance == instance &&
          other.traceId == traceId &&
          other.errors == errors &&
          other.planLimit == planLimit;

  @override
  int get hashCode =>
      type.hashCode +
      title.hashCode +
      status.hashCode +
      code.hashCode +
      detail.hashCode +
      instance.hashCode +
      traceId.hashCode +
      errors.hashCode +
      planLimit.hashCode;

  factory PlanLimitProblem.fromJson(Map<String, dynamic> json) =>
      _$PlanLimitProblemFromJson(json);

  Map<String, dynamic> toJson() => _$PlanLimitProblemToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
