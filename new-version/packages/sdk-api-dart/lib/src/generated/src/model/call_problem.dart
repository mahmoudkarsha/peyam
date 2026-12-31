//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/problem_errors_inner.dart';
import 'package:json_annotation/json_annotation.dart';

part 'call_problem.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class CallProblem {
  /// Returns a new [CallProblem] instance.
  CallProblem({
    required this.type,

    required this.title,

    required this.status,

    required this.code,

    this.detail,

    this.instance,

    this.traceId,

    this.errors,

    this.callId,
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

  /// Only with `CALL_IN_PROGRESS`: the call of this conversation, to join it.
  @JsonKey(name: r'callId', required: false, includeIfNull: false)
  final String? callId;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is CallProblem &&
          other.type == type &&
          other.title == title &&
          other.status == status &&
          other.code == code &&
          other.detail == detail &&
          other.instance == instance &&
          other.traceId == traceId &&
          other.errors == errors &&
          other.callId == callId;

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
      callId.hashCode;

  factory CallProblem.fromJson(Map<String, dynamic> json) =>
      _$CallProblemFromJson(json);

  Map<String, dynamic> toJson() => _$CallProblemToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
