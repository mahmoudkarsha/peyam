//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/customer_organization_ref.dart';
import 'package:sdk_api/src/generated/src/model/customer_owner.dart';
import 'package:sdk_api/src/generated/src/model/customer_switches.dart';
import 'package:json_annotation/json_annotation.dart';

part 'customer.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class Customer {
  /// Returns a new [Customer] instance.
  Customer({
    required this.id,

    required this.name,

    required this.maxOrganizations,

    required this.organizationCount,

    required this.switches,

    this.owner,

    required this.organizations,

    required this.createdAt,

    this.deletedAt,

    this.erasedFrom,
  });

  @JsonKey(name: r'id', required: true, includeIfNull: false)
  final String id;

  @JsonKey(name: r'name', required: true, includeIfNull: false)
  final String name;

  @JsonKey(name: r'maxOrganizations', required: true, includeIfNull: false)
  final int maxOrganizations;

  @JsonKey(name: r'organizationCount', required: true, includeIfNull: false)
  final int organizationCount;

  @JsonKey(name: r'switches', required: true, includeIfNull: false)
  final CustomerSwitches switches;

  /// Missing when the account is gone.
  @JsonKey(name: r'owner', required: false, includeIfNull: false)
  final CustomerOwner? owner;

  @JsonKey(name: r'organizations', required: true, includeIfNull: false)
  final List<CustomerOrganizationRef> organizations;

  @JsonKey(name: r'createdAt', required: true, includeIfNull: false)
  final DateTime createdAt;

  /// Missing unless it was deleted.
  @JsonKey(name: r'deletedAt', required: false, includeIfNull: false)
  final DateTime? deletedAt;

  /// When a deleted customer is erased for good. Until then it can come back.
  @JsonKey(name: r'erasedFrom', required: false, includeIfNull: false)
  final DateTime? erasedFrom;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is Customer &&
          other.id == id &&
          other.name == name &&
          other.maxOrganizations == maxOrganizations &&
          other.organizationCount == organizationCount &&
          other.switches == switches &&
          other.owner == owner &&
          other.organizations == organizations &&
          other.createdAt == createdAt &&
          other.deletedAt == deletedAt &&
          other.erasedFrom == erasedFrom;

  @override
  int get hashCode =>
      id.hashCode +
      name.hashCode +
      maxOrganizations.hashCode +
      organizationCount.hashCode +
      switches.hashCode +
      owner.hashCode +
      organizations.hashCode +
      createdAt.hashCode +
      deletedAt.hashCode +
      erasedFrom.hashCode;

  factory Customer.fromJson(Map<String, dynamic> json) =>
      _$CustomerFromJson(json);

  Map<String, dynamic> toJson() => _$CustomerToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
