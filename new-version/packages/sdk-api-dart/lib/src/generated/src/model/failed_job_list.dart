//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/failed_job.dart';
import 'package:json_annotation/json_annotation.dart';

part 'failed_job_list.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class FailedJobList {
  /// Returns a new [FailedJobList] instance.
  FailedJobList({required this.items, this.nextCursor});

  @JsonKey(name: r'items', required: true, includeIfNull: false)
  final List<FailedJob> items;

  /// Missing on the last page.
  @JsonKey(name: r'nextCursor', required: false, includeIfNull: false)
  final String? nextCursor;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is FailedJobList &&
          other.items == items &&
          other.nextCursor == nextCursor;

  @override
  int get hashCode => items.hashCode + nextCursor.hashCode;

  factory FailedJobList.fromJson(Map<String, dynamic> json) =>
      _$FailedJobListFromJson(json);

  Map<String, dynamic> toJson() => _$FailedJobListToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
