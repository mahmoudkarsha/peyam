//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/price.dart';
import 'package:sdk_api/src/generated/src/model/plan_limits.dart';
import 'package:json_annotation/json_annotation.dart';

part 'plan_changes.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class PlanChanges {
  /// Returns a new [PlanChanges] instance.
  PlanChanges({
    required this.version,

    this.name,

    this.description,

    this.price,

    this.trialDays,

    this.limits,

    this.isVisible,

    this.isDefault,
  });

  /// Of the plan that was changed. An older one is `CONCURRENT_CHANGE`.
  @JsonKey(name: r'version', required: true, includeIfNull: false)
  final int version;

  @JsonKey(name: r'name', required: false, includeIfNull: false)
  final String? name;

  @JsonKey(name: r'description', required: false, includeIfNull: false)
  final String? description;

  @JsonKey(name: r'price', required: false, includeIfNull: false)
  final Price? price;

  /// Counts for new customers only.
  // minimum: 0
  // maximum: 365
  @JsonKey(name: r'trialDays', required: false, includeIfNull: false)
  final int? trialDays;

  /// Takes the place of all limits. It counts at once for everybody who has the plan.
  @JsonKey(name: r'limits', required: false, includeIfNull: false)
  final PlanLimits? limits;

  @JsonKey(name: r'isVisible', required: false, includeIfNull: false)
  final bool? isVisible;

  /// The plan of customers who sign up, or who are made without one. The one before it no longer is.
  @JsonKey(name: r'isDefault', required: false, includeIfNull: false)
  final bool? isDefault;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is PlanChanges &&
          other.version == version &&
          other.name == name &&
          other.description == description &&
          other.price == price &&
          other.trialDays == trialDays &&
          other.limits == limits &&
          other.isVisible == isVisible &&
          other.isDefault == isDefault;

  @override
  int get hashCode =>
      version.hashCode +
      name.hashCode +
      (description == null ? 0 : description.hashCode) +
      (price == null ? 0 : price.hashCode) +
      trialDays.hashCode +
      limits.hashCode +
      isVisible.hashCode +
      isDefault.hashCode;

  factory PlanChanges.fromJson(Map<String, dynamic> json) =>
      _$PlanChangesFromJson(json);

  Map<String, dynamic> toJson() => _$PlanChangesToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
