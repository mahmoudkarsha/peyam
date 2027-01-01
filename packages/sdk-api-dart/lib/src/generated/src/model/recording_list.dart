//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/recording.dart';
import 'package:json_annotation/json_annotation.dart';

part 'recording_list.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class RecordingList {
  /// Returns a new [RecordingList] instance.
  RecordingList({required this.items, this.nextCursor});

  @JsonKey(name: r'items', required: true, includeIfNull: false)
  final List<Recording> items;

  /// Missing on the last page.
  @JsonKey(name: r'nextCursor', required: false, includeIfNull: false)
  final String? nextCursor;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is RecordingList &&
          other.items == items &&
          other.nextCursor == nextCursor;

  @override
  int get hashCode => items.hashCode + nextCursor.hashCode;

  factory RecordingList.fromJson(Map<String, dynamic> json) =>
      _$RecordingListFromJson(json);

  Map<String, dynamic> toJson() => _$RecordingListToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
