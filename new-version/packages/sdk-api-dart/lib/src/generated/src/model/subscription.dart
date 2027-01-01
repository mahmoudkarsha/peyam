//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/plan_ref.dart';
import 'package:sdk_api/src/generated/src/model/paid_by.dart';
import 'package:sdk_api/src/generated/src/model/subscription_access.dart';
import 'package:sdk_api/src/generated/src/model/subscription_usage.dart';
import 'package:sdk_api/src/generated/src/model/plan_limits.dart';
import 'package:sdk_api/src/generated/src/model/subscription_contact.dart';
import 'package:json_annotation/json_annotation.dart';

part 'subscription.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class Subscription {
  /// Returns a new [Subscription] instance.
  Subscription({
    required this.plan,

    required this.paidBy,

    required this.access,

    required this.paidUntil,

    this.readOnlyFrom,

    required this.isCancelled,

    required this.limits,

    required this.usage,

    required this.contact,
  });

  @JsonKey(name: r'plan', required: true, includeIfNull: false)
  final PlanRef plan;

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

  /// When it becomes read-only without a payment.
  @JsonKey(name: r'readOnlyFrom', required: false, includeIfNull: false)
  final DateTime? readOnlyFrom;

  @JsonKey(name: r'isCancelled', required: true, includeIfNull: false)
  final bool isCancelled;

  @JsonKey(name: r'limits', required: true, includeIfNull: false)
  final PlanLimits limits;

  @JsonKey(name: r'usage', required: true, includeIfNull: false)
  final SubscriptionUsage usage;

  @JsonKey(name: r'contact', required: true, includeIfNull: false)
  final SubscriptionContact contact;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is Subscription &&
          other.plan == plan &&
          other.paidBy == paidBy &&
          other.access == access &&
          other.paidUntil == paidUntil &&
          other.readOnlyFrom == readOnlyFrom &&
          other.isCancelled == isCancelled &&
          other.limits == limits &&
          other.usage == usage &&
          other.contact == contact;

  @override
  int get hashCode =>
      plan.hashCode +
      paidBy.hashCode +
      access.hashCode +
      paidUntil.hashCode +
      readOnlyFrom.hashCode +
      isCancelled.hashCode +
      limits.hashCode +
      usage.hashCode +
      contact.hashCode;

  factory Subscription.fromJson(Map<String, dynamic> json) =>
      _$SubscriptionFromJson(json);

  Map<String, dynamic> toJson() => _$SubscriptionToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
