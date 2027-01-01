//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'customer_organization_ref.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class CustomerOrganizationRef {
  /// Returns a new [CustomerOrganizationRef] instance.
  CustomerOrganizationRef({
    required this.id,

    required this.name,

    required this.slug,

    required this.members,

    this.suspendedAt,
  });

  @JsonKey(name: r'id', required: true, includeIfNull: false)
  final String id;

  @JsonKey(name: r'name', required: true, includeIfNull: false)
  final String name;

  @JsonKey(name: r'slug', required: true, includeIfNull: false)
  final String slug;

  @JsonKey(name: r'members', required: true, includeIfNull: false)
  final int members;

  /// Missing unless suspended.
  @JsonKey(name: r'suspendedAt', required: false, includeIfNull: false)
  final DateTime? suspendedAt;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is CustomerOrganizationRef &&
          other.id == id &&
          other.name == name &&
          other.slug == slug &&
          other.members == members &&
          other.suspendedAt == suspendedAt;

  @override
  int get hashCode =>
      id.hashCode +
      name.hashCode +
      slug.hashCode +
      members.hashCode +
      suspendedAt.hashCode;

  factory CustomerOrganizationRef.fromJson(Map<String, dynamic> json) =>
      _$CustomerOrganizationRefFromJson(json);

  Map<String, dynamic> toJson() => _$CustomerOrganizationRefToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
