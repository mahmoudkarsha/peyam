//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'organization_export_record_organization.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class OrganizationExportRecordOrganization {
  /// Returns a new [OrganizationExportRecordOrganization] instance.
  OrganizationExportRecordOrganization({
    required this.id,

    required this.name,

    required this.exportedAt,
  });

  @JsonKey(name: r'id', required: true, includeIfNull: false)
  final String id;

  @JsonKey(name: r'name', required: true, includeIfNull: false)
  final String name;

  @JsonKey(name: r'exportedAt', required: true, includeIfNull: false)
  final DateTime exportedAt;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is OrganizationExportRecordOrganization &&
          other.id == id &&
          other.name == name &&
          other.exportedAt == exportedAt;

  @override
  int get hashCode => id.hashCode + name.hashCode + exportedAt.hashCode;

  factory OrganizationExportRecordOrganization.fromJson(
    Map<String, dynamic> json,
  ) => _$OrganizationExportRecordOrganizationFromJson(json);

  Map<String, dynamic> toJson() =>
      _$OrganizationExportRecordOrganizationToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
