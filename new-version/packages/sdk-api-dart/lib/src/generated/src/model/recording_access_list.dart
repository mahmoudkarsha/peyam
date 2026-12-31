//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/recording_access.dart';
import 'package:json_annotation/json_annotation.dart';

part 'recording_access_list.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class RecordingAccessList {
  /// Returns a new [RecordingAccessList] instance.
  RecordingAccessList({required this.items, this.nextCursor});

  @JsonKey(name: r'items', required: true, includeIfNull: false)
  final List<RecordingAccess> items;

  /// Missing on the last page.
  @JsonKey(name: r'nextCursor', required: false, includeIfNull: false)
  final String? nextCursor;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is RecordingAccessList &&
          other.items == items &&
          other.nextCursor == nextCursor;

  @override
  int get hashCode => items.hashCode + nextCursor.hashCode;

  factory RecordingAccessList.fromJson(Map<String, dynamic> json) =>
      _$RecordingAccessListFromJson(json);

  Map<String, dynamic> toJson() => _$RecordingAccessListToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
