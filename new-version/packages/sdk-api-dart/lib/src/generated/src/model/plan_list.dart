//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/plan.dart';
import 'package:json_annotation/json_annotation.dart';

part 'plan_list.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class PlanList {
  /// Returns a new [PlanList] instance.
  PlanList({required this.items});

  @JsonKey(name: r'items', required: true, includeIfNull: false)
  final List<Plan> items;

  @override
  bool operator ==(Object other) =>
      identical(this, other) || other is PlanList && other.items == items;

  @override
  int get hashCode => items.hashCode;

  factory PlanList.fromJson(Map<String, dynamic> json) =>
      _$PlanListFromJson(json);

  Map<String, dynamic> toJson() => _$PlanListToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
