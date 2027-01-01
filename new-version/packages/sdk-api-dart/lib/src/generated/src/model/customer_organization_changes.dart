//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'customer_organization_changes.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class CustomerOrganizationChanges {
  /// Returns a new [CustomerOrganizationChanges] instance.
  CustomerOrganizationChanges({required this.name});

  @JsonKey(name: r'name', required: true, includeIfNull: false)
  final String name;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is CustomerOrganizationChanges && other.name == name;

  @override
  int get hashCode => name.hashCode;

  factory CustomerOrganizationChanges.fromJson(Map<String, dynamic> json) =>
      _$CustomerOrganizationChangesFromJson(json);

  Map<String, dynamic> toJson() => _$CustomerOrganizationChangesToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
