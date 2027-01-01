//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/organization_role.dart';
import 'package:json_annotation/json_annotation.dart';

part 'me_organizations_inner.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class MeOrganizationsInner {
  /// Returns a new [MeOrganizationsInner] instance.
  MeOrganizationsInner({
    required this.id,

    required this.name,

    required this.slug,

    required this.role,
  });

  @JsonKey(name: r'id', required: true, includeIfNull: false)
  final String id;

  @JsonKey(name: r'name', required: true, includeIfNull: false)
  final String name;

  @JsonKey(name: r'slug', required: true, includeIfNull: false)
  final String slug;

  @JsonKey(
    name: r'role',
    required: true,
    includeIfNull: false,
    unknownEnumValue: OrganizationRole.unknownDefaultOpenApi,
  )
  final OrganizationRole role;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is MeOrganizationsInner &&
          other.id == id &&
          other.name == name &&
          other.slug == slug &&
          other.role == role;

  @override
  int get hashCode =>
      id.hashCode + name.hashCode + slug.hashCode + role.hashCode;

  factory MeOrganizationsInner.fromJson(Map<String, dynamic> json) =>
      _$MeOrganizationsInnerFromJson(json);

  Map<String, dynamic> toJson() => _$MeOrganizationsInnerToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
