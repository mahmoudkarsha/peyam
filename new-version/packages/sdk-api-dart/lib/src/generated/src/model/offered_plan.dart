//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/price.dart';
import 'package:sdk_api/src/generated/src/model/plan_limits.dart';
import 'package:json_annotation/json_annotation.dart';

part 'offered_plan.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class OfferedPlan {
  /// Returns a new [OfferedPlan] instance.
  OfferedPlan({
    required this.id,

    required this.name,

    this.description,

    this.price,

    required this.limits,
  });

  @JsonKey(name: r'id', required: true, includeIfNull: false)
  final String id;

  @JsonKey(name: r'name', required: true, includeIfNull: false)
  final String name;

  @JsonKey(name: r'description', required: false, includeIfNull: false)
  final String? description;

  @JsonKey(name: r'price', required: false, includeIfNull: false)
  final Price? price;

  @JsonKey(name: r'limits', required: true, includeIfNull: false)
  final PlanLimits limits;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is OfferedPlan &&
          other.id == id &&
          other.name == name &&
          other.description == description &&
          other.price == price &&
          other.limits == limits;

  @override
  int get hashCode =>
      id.hashCode +
      name.hashCode +
      description.hashCode +
      price.hashCode +
      limits.hashCode;

  factory OfferedPlan.fromJson(Map<String, dynamic> json) =>
      _$OfferedPlanFromJson(json);

  Map<String, dynamic> toJson() => _$OfferedPlanToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
