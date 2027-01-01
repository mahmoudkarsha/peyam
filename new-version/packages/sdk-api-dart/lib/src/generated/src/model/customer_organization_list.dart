//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/customer_organization_summary.dart';
import 'package:json_annotation/json_annotation.dart';

part 'customer_organization_list.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class CustomerOrganizationList {
  /// Returns a new [CustomerOrganizationList] instance.
  CustomerOrganizationList({required this.items, this.nextCursor});

  @JsonKey(name: r'items', required: true, includeIfNull: false)
  final List<CustomerOrganizationSummary> items;

  /// Missing on the last page.
  @JsonKey(name: r'nextCursor', required: false, includeIfNull: false)
  final String? nextCursor;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is CustomerOrganizationList &&
          other.items == items &&
          other.nextCursor == nextCursor;

  @override
  int get hashCode => items.hashCode + nextCursor.hashCode;

  factory CustomerOrganizationList.fromJson(Map<String, dynamic> json) =>
      _$CustomerOrganizationListFromJson(json);

  Map<String, dynamic> toJson() => _$CustomerOrganizationListToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
