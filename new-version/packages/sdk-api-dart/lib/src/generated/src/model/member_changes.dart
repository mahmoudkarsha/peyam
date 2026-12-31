//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/member_role.dart';
import 'package:json_annotation/json_annotation.dart';

part 'member_changes.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class MemberChanges {
  /// Returns a new [MemberChanges] instance.
  MemberChanges({this.handle, this.role, this.createsGroups});

  /// Letters and digits of every script, `.`, `_` and `-`. Unique in the organization; upper and lower case count as the same.
  @JsonKey(name: r'handle', required: false, includeIfNull: false)
  final String? handle;

  @JsonKey(
    name: r'role',
    required: false,
    includeIfNull: false,
    unknownEnumValue: MemberRole.unknownDefaultOpenApi,
  )
  final MemberRole? role;

  @JsonKey(name: r'createsGroups', required: false, includeIfNull: false)
  final bool? createsGroups;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is MemberChanges &&
          other.handle == handle &&
          other.role == role &&
          other.createsGroups == createsGroups;

  @override
  int get hashCode => handle.hashCode + role.hashCode + createsGroups.hashCode;

  factory MemberChanges.fromJson(Map<String, dynamic> json) =>
      _$MemberChangesFromJson(json);

  Map<String, dynamic> toJson() => _$MemberChangesToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
