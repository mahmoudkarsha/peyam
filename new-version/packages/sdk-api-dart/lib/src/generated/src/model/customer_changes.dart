//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'customer_changes.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class CustomerChanges {
  /// Returns a new [CustomerChanges] instance.
  CustomerChanges({
    this.maxOrganizations,

    this.loginEnabled,

    this.registrationEnabled,
  });

  // minimum: 1
  // maximum: 1000
  @JsonKey(name: r'maxOrganizations', required: false, includeIfNull: false)
  final int? maxOrganizations;

  @JsonKey(name: r'loginEnabled', required: false, includeIfNull: false)
  final bool? loginEnabled;

  @JsonKey(name: r'registrationEnabled', required: false, includeIfNull: false)
  final bool? registrationEnabled;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is CustomerChanges &&
          other.maxOrganizations == maxOrganizations &&
          other.loginEnabled == loginEnabled &&
          other.registrationEnabled == registrationEnabled;

  @override
  int get hashCode =>
      maxOrganizations.hashCode +
      loginEnabled.hashCode +
      registrationEnabled.hashCode;

  factory CustomerChanges.fromJson(Map<String, dynamic> json) =>
      _$CustomerChangesFromJson(json);

  Map<String, dynamic> toJson() => _$CustomerChangesToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
