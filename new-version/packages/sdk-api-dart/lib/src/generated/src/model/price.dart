//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'price.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class Price {
  /// Returns a new [Price] instance.
  Price({required this.amountMinor, required this.currency});

  /// In the smallest unit: `1999` is 19.99.
  // minimum: 0
  // maximum: 1000000000000
  @JsonKey(name: r'amountMinor', required: true, includeIfNull: false)
  final int amountMinor;

  /// ISO 4217, such as `EUR`.
  @JsonKey(name: r'currency', required: true, includeIfNull: false)
  final String currency;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is Price &&
          other.amountMinor == amountMinor &&
          other.currency == currency;

  @override
  int get hashCode => amountMinor.hashCode + currency.hashCode;

  factory Price.fromJson(Map<String, dynamic> json) => _$PriceFromJson(json);

  Map<String, dynamic> toJson() => _$PriceToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
