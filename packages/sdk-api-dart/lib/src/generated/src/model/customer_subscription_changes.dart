//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/extra_limits.dart';
import 'package:json_annotation/json_annotation.dart';

part 'customer_subscription_changes.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class CustomerSubscriptionChanges {
  /// Returns a new [CustomerSubscriptionChanges] instance.
  CustomerSubscriptionChanges({
    this.planId,

    this.paidUntil,

    this.isCancelled,

    this.extraLimits,

    this.note,
  });

  @JsonKey(name: r'planId', required: false, includeIfNull: false)
  final String? planId;

  /// To correct the day, or for an agreement without a payment. A trial stays a trial.
  @JsonKey(name: r'paidUntil', required: false, includeIfNull: false)
  final DateTime? paidUntil;

  /// `true`: it goes on until `paidUntil`, and is read-only after it at once.
  @JsonKey(name: r'isCancelled', required: false, includeIfNull: false)
  final bool? isCancelled;

  /// Takes the place of all extra limits of this customer.
  @JsonKey(name: r'extraLimits', required: false, includeIfNull: false)
  final ExtraLimits? extraLimits;

  /// For us only. No bank details.
  @JsonKey(name: r'note', required: false, includeIfNull: false)
  final String? note;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is CustomerSubscriptionChanges &&
          other.planId == planId &&
          other.paidUntil == paidUntil &&
          other.isCancelled == isCancelled &&
          other.extraLimits == extraLimits &&
          other.note == note;

  @override
  int get hashCode =>
      planId.hashCode +
      paidUntil.hashCode +
      isCancelled.hashCode +
      extraLimits.hashCode +
      note.hashCode;

  factory CustomerSubscriptionChanges.fromJson(Map<String, dynamic> json) =>
      _$CustomerSubscriptionChangesFromJson(json);

  Map<String, dynamic> toJson() => _$CustomerSubscriptionChangesToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
