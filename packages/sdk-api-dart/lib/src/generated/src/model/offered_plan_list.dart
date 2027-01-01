//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/offered_plan.dart';
import 'package:json_annotation/json_annotation.dart';

part 'offered_plan_list.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class OfferedPlanList {
  /// Returns a new [OfferedPlanList] instance.
  OfferedPlanList({required this.items});

  @JsonKey(name: r'items', required: true, includeIfNull: false)
  final List<OfferedPlan> items;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is OfferedPlanList && other.items == items;

  @override
  int get hashCode => items.hashCode;

  factory OfferedPlanList.fromJson(Map<String, dynamic> json) =>
      _$OfferedPlanListFromJson(json);

  Map<String, dynamic> toJson() => _$OfferedPlanListToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
