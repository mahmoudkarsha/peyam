//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/plan_limit_name.dart';
import 'package:json_annotation/json_annotation.dart';

part 'plan_limit.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class PlanLimit {
  /// Returns a new [PlanLimit] instance.
  PlanLimit({required this.name, required this.value});

  @JsonKey(
    name: r'name',
    required: true,
    includeIfNull: false,
    unknownEnumValue: PlanLimitName.unknownDefaultOpenApi,
  )
  final PlanLimitName name;

  /// What the plan allows.
  @JsonKey(name: r'value', required: true, includeIfNull: false)
  final int value;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is PlanLimit && other.name == name && other.value == value;

  @override
  int get hashCode => name.hashCode + value.hashCode;

  factory PlanLimit.fromJson(Map<String, dynamic> json) =>
      _$PlanLimitFromJson(json);

  Map<String, dynamic> toJson() => _$PlanLimitToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
