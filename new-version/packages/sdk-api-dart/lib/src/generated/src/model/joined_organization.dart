//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'joined_organization.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class JoinedOrganization {
  /// Returns a new [JoinedOrganization] instance.
  JoinedOrganization({required this.id, required this.name});

  @JsonKey(name: r'id', required: true, includeIfNull: false)
  final String id;

  @JsonKey(name: r'name', required: true, includeIfNull: false)
  final String name;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is JoinedOrganization && other.id == id && other.name == name;

  @override
  int get hashCode => id.hashCode + name.hashCode;

  factory JoinedOrganization.fromJson(Map<String, dynamic> json) =>
      _$JoinedOrganizationFromJson(json);

  Map<String, dynamic> toJson() => _$JoinedOrganizationToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
