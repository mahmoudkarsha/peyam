//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'new_customer.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class NewCustomer {
  /// Returns a new [NewCustomer] instance.
  NewCustomer({
    required this.name,

    required this.organizationName,

    required this.organizationSlug,

    required this.ownerName,

    required this.ownerEmail,

    this.ownerLocale,

    required this.access,

    this.temporaryPassword,

    this.maxOrganizations = 1,

    this.planId,

    this.paidUntil,
  });

  @JsonKey(name: r'name', required: true, includeIfNull: false)
  final String name;

  @JsonKey(name: r'organizationName', required: true, includeIfNull: false)
  final String organizationName;

  /// The organization's short name for addresses. No two organizations have the same.
  @JsonKey(name: r'organizationSlug', required: true, includeIfNull: false)
  final String organizationSlug;

  @JsonKey(name: r'ownerName', required: true, includeIfNull: false)
  final String ownerName;

  @JsonKey(name: r'ownerEmail', required: true, includeIfNull: false)
  final String ownerEmail;

  /// The language of the owner, for the emails and the apps. Missing means the one that the request names in `Accept-Language`, else `en`.
  @JsonKey(name: r'ownerLocale', required: false, includeIfNull: false)
  final Object? ownerLocale;

  /// How the owner gets in.
  @JsonKey(
    name: r'access',
    required: true,
    includeIfNull: false,
    unknownEnumValue: NewCustomerAccessEnum.unknownDefaultOpenApi,
  )
  final NewCustomerAccessEnum access;

  /// Needed with `PASSWORD`, not allowed otherwise.
  @JsonKey(name: r'temporaryPassword', required: false, includeIfNull: false)
  final String? temporaryPassword;

  // minimum: 1
  // maximum: 1000
  @JsonKey(
    defaultValue: 1,
    name: r'maxOrganizations',
    required: false,
    includeIfNull: false,
  )
  final int? maxOrganizations;

  /// Missing: the default plan.
  @JsonKey(name: r'planId', required: false, includeIfNull: false)
  final String? planId;

  /// For a customer who has paid or has an agreement. Missing: a trial, as long as the plan says.
  @JsonKey(name: r'paidUntil', required: false, includeIfNull: false)
  final DateTime? paidUntil;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is NewCustomer &&
          other.name == name &&
          other.organizationName == organizationName &&
          other.organizationSlug == organizationSlug &&
          other.ownerName == ownerName &&
          other.ownerEmail == ownerEmail &&
          other.ownerLocale == ownerLocale &&
          other.access == access &&
          other.temporaryPassword == temporaryPassword &&
          other.maxOrganizations == maxOrganizations &&
          other.planId == planId &&
          other.paidUntil == paidUntil;

  @override
  int get hashCode =>
      name.hashCode +
      organizationName.hashCode +
      organizationSlug.hashCode +
      ownerName.hashCode +
      ownerEmail.hashCode +
      (ownerLocale == null ? 0 : ownerLocale.hashCode) +
      access.hashCode +
      temporaryPassword.hashCode +
      maxOrganizations.hashCode +
      planId.hashCode +
      paidUntil.hashCode;

  factory NewCustomer.fromJson(Map<String, dynamic> json) =>
      _$NewCustomerFromJson(json);

  Map<String, dynamic> toJson() => _$NewCustomerToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}

/// How the owner gets in.
enum NewCustomerAccessEnum {
  @JsonValue(r'INVITATION')
  INVITATION(r'INVITATION'),
  @JsonValue(r'PASSWORD')
  PASSWORD(r'PASSWORD'),
  @JsonValue(r'unknown_default_open_api')
  unknownDefaultOpenApi(r'unknown_default_open_api');

  const NewCustomerAccessEnum(this.value);

  final String value;

  @override
  String toString() => value;
}
