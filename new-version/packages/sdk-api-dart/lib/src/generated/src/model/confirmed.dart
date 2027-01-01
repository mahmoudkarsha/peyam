//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/confirmation.dart';
import 'package:json_annotation/json_annotation.dart';

part 'confirmed.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class Confirmed {
  /// Returns a new [Confirmed] instance.
  Confirmed({required this.confirmation});

  @JsonKey(name: r'confirmation', required: true, includeIfNull: false)
  final Confirmation confirmation;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is Confirmed && other.confirmation == confirmation;

  @override
  int get hashCode => confirmation.hashCode;

  factory Confirmed.fromJson(Map<String, dynamic> json) =>
      _$ConfirmedFromJson(json);

  Map<String, dynamic> toJson() => _$ConfirmedToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
