//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/price.dart';
import 'package:sdk_api/src/generated/src/model/plan_limits.dart';
import 'package:json_annotation/json_annotation.dart';

part 'new_plan.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class NewPlan {
  /// Returns a new [NewPlan] instance.
  NewPlan({
    required this.name,

    this.description,

    this.price,

    required this.trialDays,

    required this.limits,

    required this.isVisible,
  });

  @JsonKey(name: r'name', required: true, includeIfNull: false)
  final String name;

  @JsonKey(name: r'description', required: false, includeIfNull: false)
  final String? description;

  @JsonKey(name: r'price', required: false, includeIfNull: false)
  final Price? price;

  // minimum: 0
  // maximum: 365
  @JsonKey(name: r'trialDays', required: true, includeIfNull: false)
  final int trialDays;

  @JsonKey(name: r'limits', required: true, includeIfNull: false)
  final PlanLimits limits;

  /// Whether owners and admins of organizations see it among the plans that they can ask for.
  @JsonKey(name: r'isVisible', required: true, includeIfNull: false)
  final bool isVisible;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is NewPlan &&
          other.name == name &&
          other.description == description &&
          other.price == price &&
          other.trialDays == trialDays &&
          other.limits == limits &&
          other.isVisible == isVisible;

  @override
  int get hashCode =>
      name.hashCode +
      description.hashCode +
      price.hashCode +
      trialDays.hashCode +
      limits.hashCode +
      isVisible.hashCode;

  factory NewPlan.fromJson(Map<String, dynamic> json) =>
      _$NewPlanFromJson(json);

  Map<String, dynamic> toJson() => _$NewPlanToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
