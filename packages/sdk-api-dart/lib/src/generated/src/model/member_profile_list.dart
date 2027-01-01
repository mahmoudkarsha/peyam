//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/member_profile.dart';
import 'package:json_annotation/json_annotation.dart';

part 'member_profile_list.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class MemberProfileList {
  /// Returns a new [MemberProfileList] instance.
  MemberProfileList({required this.items, this.nextCursor});

  @JsonKey(name: r'items', required: true, includeIfNull: false)
  final List<MemberProfile> items;

  /// Missing on the last page.
  @JsonKey(name: r'nextCursor', required: false, includeIfNull: false)
  final String? nextCursor;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is MemberProfileList &&
          other.items == items &&
          other.nextCursor == nextCursor;

  @override
  int get hashCode => items.hashCode + nextCursor.hashCode;

  factory MemberProfileList.fromJson(Map<String, dynamic> json) =>
      _$MemberProfileListFromJson(json);

  Map<String, dynamic> toJson() => _$MemberProfileListToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
