//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'receipt.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class Receipt {
  /// Returns a new [Receipt] instance.
  Receipt({this.deliveredNumber, this.readNumber});

  // minimum: 0
  @JsonKey(name: r'deliveredNumber', required: false, includeIfNull: false)
  final int? deliveredNumber;

  // minimum: 0
  @JsonKey(name: r'readNumber', required: false, includeIfNull: false)
  final int? readNumber;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is Receipt &&
          other.deliveredNumber == deliveredNumber &&
          other.readNumber == readNumber;

  @override
  int get hashCode => deliveredNumber.hashCode + readNumber.hashCode;

  factory Receipt.fromJson(Map<String, dynamic> json) =>
      _$ReceiptFromJson(json);

  Map<String, dynamic> toJson() => _$ReceiptToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
