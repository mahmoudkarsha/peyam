//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/plan_ref.dart';
import 'package:sdk_api/src/generated/src/model/paid_by.dart';
import 'package:sdk_api/src/generated/src/model/customer_ref.dart';
import 'package:sdk_api/src/generated/src/model/subscription_access.dart';
import 'package:sdk_api/src/generated/src/model/subscription_usage.dart';
import 'package:sdk_api/src/generated/src/model/extra_limits.dart';
import 'package:sdk_api/src/generated/src/model/plan_limits.dart';
import 'package:json_annotation/json_annotation.dart';

part 'customer_subscription.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class CustomerSubscription {
  /// Returns a new [CustomerSubscription] instance.
  CustomerSubscription({
    required this.customer,

    required this.plan,

    this.nextPlan,

    required this.paidBy,

    required this.access,

    required this.paidUntil,

    required this.readOnlyFrom,

    required this.isCancelled,

    required this.limits,

    required this.extraLimits,

    required this.usage,

    this.note,
  });

  @JsonKey(name: r'customer', required: true, includeIfNull: false)
  final CustomerRef customer;

  @JsonKey(name: r'plan', required: true, includeIfNull: false)
  final PlanRef plan;

  /// A smaller plan, from `paidUntil` on. Missing when nothing changes.
  @JsonKey(name: r'nextPlan', required: false, includeIfNull: false)
  final PlanRef? nextPlan;

  @JsonKey(
    name: r'paidBy',
    required: true,
    includeIfNull: false,
    unknownEnumValue: PaidBy.unknownDefaultOpenApi,
  )
  final PaidBy paidBy;

  @JsonKey(
    name: r'access',
    required: true,
    includeIfNull: false,
    unknownEnumValue: SubscriptionAccess.unknownDefaultOpenApi,
  )
  final SubscriptionAccess access;

  @JsonKey(name: r'paidUntil', required: true, includeIfNull: false)
  final DateTime paidUntil;

  @JsonKey(name: r'readOnlyFrom', required: true, includeIfNull: false)
  final DateTime readOnlyFrom;

  @JsonKey(name: r'isCancelled', required: true, includeIfNull: false)
  final bool isCancelled;

  /// What counts: the plan with `extraLimits`.
  @JsonKey(name: r'limits', required: true, includeIfNull: false)
  final PlanLimits limits;

  @JsonKey(name: r'extraLimits', required: true, includeIfNull: false)
  final ExtraLimits extraLimits;

  @JsonKey(name: r'usage', required: true, includeIfNull: false)
  final SubscriptionUsage usage;

  @JsonKey(name: r'note', required: false, includeIfNull: false)
  final String? note;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is CustomerSubscription &&
          other.customer == customer &&
          other.plan == plan &&
          other.nextPlan == nextPlan &&
          other.paidBy == paidBy &&
          other.access == access &&
          other.paidUntil == paidUntil &&
          other.readOnlyFrom == readOnlyFrom &&
          other.isCancelled == isCancelled &&
          other.limits == limits &&
          other.extraLimits == extraLimits &&
          other.usage == usage &&
          other.note == note;

  @override
  int get hashCode =>
      customer.hashCode +
      plan.hashCode +
      nextPlan.hashCode +
      paidBy.hashCode +
      access.hashCode +
      paidUntil.hashCode +
      readOnlyFrom.hashCode +
      isCancelled.hashCode +
      limits.hashCode +
      extraLimits.hashCode +
      usage.hashCode +
      note.hashCode;

  factory CustomerSubscription.fromJson(Map<String, dynamic> json) =>
      _$CustomerSubscriptionFromJson(json);

  Map<String, dynamic> toJson() => _$CustomerSubscriptionToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
