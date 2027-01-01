//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'customer_switches.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class CustomerSwitches {
  /// Returns a new [CustomerSwitches] instance.
  CustomerSwitches({
    required this.loginEnabled,

    required this.registrationEnabled,
  });

  /// Off: its organizations are closed.
  @JsonKey(name: r'loginEnabled', required: true, includeIfNull: false)
  final bool loginEnabled;

  /// Off: nobody new gets into its organizations.
  @JsonKey(name: r'registrationEnabled', required: true, includeIfNull: false)
  final bool registrationEnabled;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is CustomerSwitches &&
          other.loginEnabled == loginEnabled &&
          other.registrationEnabled == registrationEnabled;

  @override
  int get hashCode => loginEnabled.hashCode + registrationEnabled.hashCode;

  factory CustomerSwitches.fromJson(Map<String, dynamic> json) =>
      _$CustomerSwitchesFromJson(json);

  Map<String, dynamic> toJson() => _$CustomerSwitchesToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
