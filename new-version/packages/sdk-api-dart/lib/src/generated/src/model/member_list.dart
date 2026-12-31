//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/member.dart';
import 'package:json_annotation/json_annotation.dart';

part 'member_list.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class MemberList {
  /// Returns a new [MemberList] instance.
  MemberList({required this.items, this.nextCursor});

  @JsonKey(name: r'items', required: true, includeIfNull: false)
  final List<Member> items;

  /// Missing on the last page.
  @JsonKey(name: r'nextCursor', required: false, includeIfNull: false)
  final String? nextCursor;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is MemberList &&
          other.items == items &&
          other.nextCursor == nextCursor;

  @override
  int get hashCode => items.hashCode + nextCursor.hashCode;

  factory MemberList.fromJson(Map<String, dynamic> json) =>
      _$MemberListFromJson(json);

  Map<String, dynamic> toJson() => _$MemberListToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
