//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/job_queue.dart';
import 'package:json_annotation/json_annotation.dart';

part 'job_queue_list.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class JobQueueList {
  /// Returns a new [JobQueueList] instance.
  JobQueueList({required this.items});

  @JsonKey(name: r'items', required: true, includeIfNull: false)
  final List<JobQueue> items;

  @override
  bool operator ==(Object other) =>
      identical(this, other) || other is JobQueueList && other.items == items;

  @override
  int get hashCode => items.hashCode;

  factory JobQueueList.fromJson(Map<String, dynamic> json) =>
      _$JobQueueListFromJson(json);

  Map<String, dynamic> toJson() => _$JobQueueListToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
