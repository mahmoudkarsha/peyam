//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/call.dart';
import 'package:json_annotation/json_annotation.dart';

part 'call_list.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class CallList {
  /// Returns a new [CallList] instance.
  CallList({required this.items, this.nextCursor});

  @JsonKey(name: r'items', required: true, includeIfNull: false)
  final List<Call> items;

  /// Missing on the last page.
  @JsonKey(name: r'nextCursor', required: false, includeIfNull: false)
  final String? nextCursor;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is CallList &&
          other.items == items &&
          other.nextCursor == nextCursor;

  @override
  int get hashCode => items.hashCode + nextCursor.hashCode;

  factory CallList.fromJson(Map<String, dynamic> json) =>
      _$CallListFromJson(json);

  Map<String, dynamic> toJson() => _$CallListToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
