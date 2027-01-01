//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/storage_level.dart';
import 'package:json_annotation/json_annotation.dart';

part 'organization_storage.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class OrganizationStorage {
  /// Returns a new [OrganizationStorage] instance.
  OrganizationStorage({
    required this.usedBytes,

    this.limitBytes,

    required this.level,
  });

  /// Files, pictures and recordings together.
  @JsonKey(name: r'usedBytes', required: true, includeIfNull: false)
  final int usedBytes;

  /// What the plan allows. Missing when there is no limit.
  @JsonKey(name: r'limitBytes', required: false, includeIfNull: false)
  final int? limitBytes;

  @JsonKey(
    name: r'level',
    required: true,
    includeIfNull: false,
    unknownEnumValue: StorageLevel.unknownDefaultOpenApi,
  )
  final StorageLevel level;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is OrganizationStorage &&
          other.usedBytes == usedBytes &&
          other.limitBytes == limitBytes &&
          other.level == level;

  @override
  int get hashCode => usedBytes.hashCode + limitBytes.hashCode + level.hashCode;

  factory OrganizationStorage.fromJson(Map<String, dynamic> json) =>
      _$OrganizationStorageFromJson(json);

  Map<String, dynamic> toJson() => _$OrganizationStorageToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
