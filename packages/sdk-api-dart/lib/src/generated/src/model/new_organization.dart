//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'new_organization.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class NewOrganization {
  /// Returns a new [NewOrganization] instance.
  NewOrganization({required this.name, required this.slug});

  @JsonKey(name: r'name', required: true, includeIfNull: false)
  final String name;

  /// The organization's short name for addresses. No two organizations have the same.
  @JsonKey(name: r'slug', required: true, includeIfNull: false)
  final String slug;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is NewOrganization && other.name == name && other.slug == slug;

  @override
  int get hashCode => name.hashCode + slug.hashCode;

  factory NewOrganization.fromJson(Map<String, dynamic> json) =>
      _$NewOrganizationFromJson(json);

  Map<String, dynamic> toJson() => _$NewOrganizationToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
