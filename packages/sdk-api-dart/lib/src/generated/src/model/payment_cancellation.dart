//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'payment_cancellation.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class PaymentCancellation {
  /// Returns a new [PaymentCancellation] instance.
  PaymentCancellation({this.reason});

  /// Why it is taken back. No bank details.
  @JsonKey(name: r'reason', required: false, includeIfNull: false)
  final String? reason;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is PaymentCancellation && other.reason == reason;

  @override
  int get hashCode => reason.hashCode;

  factory PaymentCancellation.fromJson(Map<String, dynamic> json) =>
      _$PaymentCancellationFromJson(json);

  Map<String, dynamic> toJson() => _$PaymentCancellationToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
