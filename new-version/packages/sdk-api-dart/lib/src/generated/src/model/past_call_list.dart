//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/past_call.dart';
import 'package:json_annotation/json_annotation.dart';

part 'past_call_list.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class PastCallList {
  /// Returns a new [PastCallList] instance.
  PastCallList({required this.items, this.nextCursor});

  @JsonKey(name: r'items', required: true, includeIfNull: false)
  final List<PastCall> items;

  /// Missing on the last page.
  @JsonKey(name: r'nextCursor', required: false, includeIfNull: false)
  final String? nextCursor;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is PastCallList &&
          other.items == items &&
          other.nextCursor == nextCursor;

  @override
  int get hashCode => items.hashCode + nextCursor.hashCode;

  factory PastCallList.fromJson(Map<String, dynamic> json) =>
      _$PastCallListFromJson(json);

  Map<String, dynamic> toJson() => _$PastCallListToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
