//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/price.dart';
import 'package:sdk_api/src/generated/src/model/plan_limits.dart';
import 'package:json_annotation/json_annotation.dart';

part 'plan.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class Plan {
  /// Returns a new [Plan] instance.
  Plan({
    required this.id,

    required this.name,

    this.description,

    this.price,

    required this.trialDays,

    required this.limits,

    required this.isVisible,

    required this.isDefault,

    this.retiredAt,

    required this.customerCount,

    required this.version,
  });

  @JsonKey(name: r'id', required: true, includeIfNull: false)
  final String id;

  @JsonKey(name: r'name', required: true, includeIfNull: false)
  final String name;

  @JsonKey(name: r'description', required: false, includeIfNull: false)
  final String? description;

  /// Missing when there is none to show.
  @JsonKey(name: r'price', required: false, includeIfNull: false)
  final Price? price;

  @JsonKey(name: r'trialDays', required: true, includeIfNull: false)
  final int trialDays;

  @JsonKey(name: r'limits', required: true, includeIfNull: false)
  final PlanLimits limits;

  @JsonKey(name: r'isVisible', required: true, includeIfNull: false)
  final bool isVisible;

  @JsonKey(name: r'isDefault', required: true, includeIfNull: false)
  final bool isDefault;

  /// Missing unless it is retired: nobody new gets it, and who has it keeps it.
  @JsonKey(name: r'retiredAt', required: false, includeIfNull: false)
  final DateTime? retiredAt;

  /// How many customers have it, or get it as their next plan: so many does a change touch.
  @JsonKey(name: r'customerCount', required: true, includeIfNull: false)
  final int customerCount;

  /// Goes up with every change. Send it back with a change.
  @JsonKey(name: r'version', required: true, includeIfNull: false)
  final int version;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is Plan &&
          other.id == id &&
          other.name == name &&
          other.description == description &&
          other.price == price &&
          other.trialDays == trialDays &&
          other.limits == limits &&
          other.isVisible == isVisible &&
          other.isDefault == isDefault &&
          other.retiredAt == retiredAt &&
          other.customerCount == customerCount &&
          other.version == version;

  @override
  int get hashCode =>
      id.hashCode +
      name.hashCode +
      description.hashCode +
      price.hashCode +
      trialDays.hashCode +
      limits.hashCode +
      isVisible.hashCode +
      isDefault.hashCode +
      retiredAt.hashCode +
      customerCount.hashCode +
      version.hashCode;

  factory Plan.fromJson(Map<String, dynamic> json) => _$PlanFromJson(json);

  Map<String, dynamic> toJson() => _$PlanToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
