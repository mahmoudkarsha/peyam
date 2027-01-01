//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/platform_user.dart';
import 'package:json_annotation/json_annotation.dart';

part 'platform_user_list.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class PlatformUserList {
  /// Returns a new [PlatformUserList] instance.
  PlatformUserList({required this.items, this.nextCursor});

  @JsonKey(name: r'items', required: true, includeIfNull: false)
  final List<PlatformUser> items;

  /// Missing on the last page.
  @JsonKey(name: r'nextCursor', required: false, includeIfNull: false)
  final String? nextCursor;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is PlatformUserList &&
          other.items == items &&
          other.nextCursor == nextCursor;

  @override
  int get hashCode => items.hashCode + nextCursor.hashCode;

  factory PlatformUserList.fromJson(Map<String, dynamic> json) =>
      _$PlatformUserListFromJson(json);

  Map<String, dynamic> toJson() => _$PlatformUserListToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
