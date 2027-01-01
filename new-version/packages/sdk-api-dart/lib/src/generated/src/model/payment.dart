//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/plan_ref.dart';
import 'package:sdk_api/src/generated/src/model/customer_ref.dart';
import 'package:json_annotation/json_annotation.dart';

part 'payment.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class Payment {
  /// Returns a new [Payment] instance.
  Payment({
    required this.id,

    required this.customer,

    required this.plan,

    required this.months,

    required this.amountMinor,

    required this.currency,

    required this.receivedOn,

    required this.paidFrom,

    required this.paidUntil,

    this.note,

    required this.recordedByName,

    this.cancelReason,

    this.cancelledAt,

    required this.createdAt,
  });

  @JsonKey(name: r'id', required: true, includeIfNull: false)
  final String id;

  @JsonKey(name: r'customer', required: true, includeIfNull: false)
  final CustomerRef customer;

  @JsonKey(name: r'plan', required: true, includeIfNull: false)
  final PlanRef plan;

  @JsonKey(name: r'months', required: true, includeIfNull: false)
  final int months;

  /// In the smallest unit: `1999` is 19.99.
  @JsonKey(name: r'amountMinor', required: true, includeIfNull: false)
  final int amountMinor;

  /// ISO 4217, such as `EUR`.
  @JsonKey(name: r'currency', required: true, includeIfNull: false)
  final String currency;

  @JsonKey(name: r'receivedOn', required: true, includeIfNull: false)
  final DateTime receivedOn;

  @JsonKey(name: r'paidFrom', required: true, includeIfNull: false)
  final DateTime paidFrom;

  @JsonKey(name: r'paidUntil', required: true, includeIfNull: false)
  final DateTime paidUntil;

  @JsonKey(name: r'note', required: false, includeIfNull: false)
  final String? note;

  @JsonKey(name: r'recordedByName', required: true, includeIfNull: false)
  final String recordedByName;

  /// Why it was taken back, when somebody said it.
  @JsonKey(name: r'cancelReason', required: false, includeIfNull: false)
  final String? cancelReason;

  /// Missing unless it was taken back.
  @JsonKey(name: r'cancelledAt', required: false, includeIfNull: false)
  final DateTime? cancelledAt;

  @JsonKey(name: r'createdAt', required: true, includeIfNull: false)
  final DateTime createdAt;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is Payment &&
          other.id == id &&
          other.customer == customer &&
          other.plan == plan &&
          other.months == months &&
          other.amountMinor == amountMinor &&
          other.currency == currency &&
          other.receivedOn == receivedOn &&
          other.paidFrom == paidFrom &&
          other.paidUntil == paidUntil &&
          other.note == note &&
          other.recordedByName == recordedByName &&
          other.cancelReason == cancelReason &&
          other.cancelledAt == cancelledAt &&
          other.createdAt == createdAt;

  @override
  int get hashCode =>
      id.hashCode +
      customer.hashCode +
      plan.hashCode +
      months.hashCode +
      amountMinor.hashCode +
      currency.hashCode +
      receivedOn.hashCode +
      paidFrom.hashCode +
      paidUntil.hashCode +
      note.hashCode +
      recordedByName.hashCode +
      cancelReason.hashCode +
      cancelledAt.hashCode +
      createdAt.hashCode;

  factory Payment.fromJson(Map<String, dynamic> json) =>
      _$PaymentFromJson(json);

  Map<String, dynamic> toJson() => _$PaymentToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
