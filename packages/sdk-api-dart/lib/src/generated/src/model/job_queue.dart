//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'job_queue.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class JobQueue {
  /// Returns a new [JobQueue] instance.
  JobQueue({required this.name, required this.failedJobs});

  /// Each kind of work has a queue of its own. New ones can be added at any time.
  @JsonKey(name: r'name', required: true, includeIfNull: false)
  final String name;

  // minimum: 1
  @JsonKey(name: r'failedJobs', required: true, includeIfNull: false)
  final int failedJobs;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is JobQueue && other.name == name && other.failedJobs == failedJobs;

  @override
  int get hashCode => name.hashCode + failedJobs.hashCode;

  factory JobQueue.fromJson(Map<String, dynamic> json) =>
      _$JobQueueFromJson(json);

  Map<String, dynamic> toJson() => _$JobQueueToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
