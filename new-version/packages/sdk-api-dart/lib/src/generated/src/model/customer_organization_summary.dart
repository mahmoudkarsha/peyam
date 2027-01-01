//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'customer_organization_summary.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class CustomerOrganizationSummary {
  /// Returns a new [CustomerOrganizationSummary] instance.
  CustomerOrganizationSummary({
    required this.id,

    required this.customerId,

    required this.name,

    required this.slug,

    required this.createdAt,

    required this.members,

    this.suspendedAt,
  });

  @JsonKey(name: r'id', required: true, includeIfNull: false)
  final String id;

  @JsonKey(name: r'customerId', required: true, includeIfNull: false)
  final String customerId;

  @JsonKey(name: r'name', required: true, includeIfNull: false)
  final String name;

  @JsonKey(name: r'slug', required: true, includeIfNull: false)
  final String slug;

  @JsonKey(name: r'createdAt', required: true, includeIfNull: false)
  final DateTime createdAt;

  @JsonKey(name: r'members', required: true, includeIfNull: false)
  final int members;

  /// Missing unless suspended.
  @JsonKey(name: r'suspendedAt', required: false, includeIfNull: false)
  final DateTime? suspendedAt;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is CustomerOrganizationSummary &&
          other.id == id &&
          other.customerId == customerId &&
          other.name == name &&
          other.slug == slug &&
          other.createdAt == createdAt &&
          other.members == members &&
          other.suspendedAt == suspendedAt;

  @override
  int get hashCode =>
      id.hashCode +
      customerId.hashCode +
      name.hashCode +
      slug.hashCode +
      createdAt.hashCode +
      members.hashCode +
      suspendedAt.hashCode;

  factory CustomerOrganizationSummary.fromJson(Map<String, dynamic> json) =>
      _$CustomerOrganizationSummaryFromJson(json);

  Map<String, dynamic> toJson() => _$CustomerOrganizationSummaryToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
