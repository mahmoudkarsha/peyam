//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'new_payment.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class NewPayment {
  /// Returns a new [NewPayment] instance.
  NewPayment({
    required this.customerId,

    this.planId,

    required this.months,

    required this.amountMinor,

    required this.currency,

    required this.receivedOn,

    this.note,
  });

  @JsonKey(name: r'customerId', required: true, includeIfNull: false)
  final String customerId;

  /// The plan that was paid for. Missing: the present one. It follows the rules of `updateCustomerSubscription`.
  @JsonKey(name: r'planId', required: false, includeIfNull: false)
  final String? planId;

  // minimum: 1
  // maximum: 36
  @JsonKey(name: r'months', required: true, includeIfNull: false)
  final int months;

  // minimum: 0
  // maximum: 1000000000000
  @JsonKey(name: r'amountMinor', required: true, includeIfNull: false)
  final int amountMinor;

  /// ISO 4217, such as `EUR`.
  @JsonKey(name: r'currency', required: true, includeIfNull: false)
  final String currency;

  /// The day on which the money arrived. Not in the future.
  @JsonKey(name: r'receivedOn', required: true, includeIfNull: false)
  final DateTime receivedOn;

  /// Such as the number of the invoice. No bank details.
  @JsonKey(name: r'note', required: false, includeIfNull: false)
  final String? note;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is NewPayment &&
          other.customerId == customerId &&
          other.planId == planId &&
          other.months == months &&
          other.amountMinor == amountMinor &&
          other.currency == currency &&
          other.receivedOn == receivedOn &&
          other.note == note;

  @override
  int get hashCode =>
      customerId.hashCode +
      planId.hashCode +
      months.hashCode +
      amountMinor.hashCode +
      currency.hashCode +
      receivedOn.hashCode +
      note.hashCode;

  factory NewPayment.fromJson(Map<String, dynamic> json) =>
      _$NewPaymentFromJson(json);

  Map<String, dynamic> toJson() => _$NewPaymentToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
