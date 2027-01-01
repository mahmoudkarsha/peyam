//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/organization_member.dart';
import 'package:json_annotation/json_annotation.dart';

part 'customer_organization.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class CustomerOrganization {
  /// Returns a new [CustomerOrganization] instance.
  CustomerOrganization({
    required this.id,

    required this.customerId,

    required this.name,

    required this.slug,

    required this.createdAt,

    this.suspendedAt,

    this.suspendedReason,

    required this.members,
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

  /// Missing unless suspended.
  @JsonKey(name: r'suspendedAt', required: false, includeIfNull: false)
  final DateTime? suspendedAt;

  /// Missing unless nobody may use it: it is suspended, or its owner deleted it and its data waits for the removal.
  @JsonKey(name: r'suspendedReason', required: false, includeIfNull: false)
  final String? suspendedReason;

  /// The oldest first.
  @JsonKey(name: r'members', required: true, includeIfNull: false)
  final List<OrganizationMember> members;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is CustomerOrganization &&
          other.id == id &&
          other.customerId == customerId &&
          other.name == name &&
          other.slug == slug &&
          other.createdAt == createdAt &&
          other.suspendedAt == suspendedAt &&
          other.suspendedReason == suspendedReason &&
          other.members == members;

  @override
  int get hashCode =>
      id.hashCode +
      customerId.hashCode +
      name.hashCode +
      slug.hashCode +
      createdAt.hashCode +
      suspendedAt.hashCode +
      suspendedReason.hashCode +
      members.hashCode;

  factory CustomerOrganization.fromJson(Map<String, dynamic> json) =>
      _$CustomerOrganizationFromJson(json);

  Map<String, dynamic> toJson() => _$CustomerOrganizationToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
