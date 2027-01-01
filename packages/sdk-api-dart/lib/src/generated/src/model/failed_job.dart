//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'failed_job.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class FailedJob {
  /// Returns a new [FailedJob] instance.
  FailedJob({
    required this.id,

    required this.queue,

    required this.name,

    this.organizationId,

    this.errorCode,

    required this.attemptsMade,

    required this.createdAt,

    this.finishedAt,
  });

  @JsonKey(name: r'id', required: true, includeIfNull: false)
  final String id;

  /// Each kind of work has a queue of its own. New ones can be added at any time.
  @JsonKey(name: r'queue', required: true, includeIfNull: false)
  final String queue;

  /// The kind of work.
  @JsonKey(name: r'name', required: true, includeIfNull: false)
  final String name;

  /// Missing for work of no organization.
  @JsonKey(name: r'organizationId', required: false, includeIfNull: false)
  final String? organizationId;

  @JsonKey(name: r'errorCode', required: false, includeIfNull: false)
  final String? errorCode;

  @JsonKey(name: r'attemptsMade', required: true, includeIfNull: false)
  final int attemptsMade;

  @JsonKey(name: r'createdAt', required: true, includeIfNull: false)
  final DateTime createdAt;

  @JsonKey(name: r'finishedAt', required: false, includeIfNull: false)
  final DateTime? finishedAt;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is FailedJob &&
          other.id == id &&
          other.queue == queue &&
          other.name == name &&
          other.organizationId == organizationId &&
          other.errorCode == errorCode &&
          other.attemptsMade == attemptsMade &&
          other.createdAt == createdAt &&
          other.finishedAt == finishedAt;

  @override
  int get hashCode =>
      id.hashCode +
      queue.hashCode +
      name.hashCode +
      organizationId.hashCode +
      errorCode.hashCode +
      attemptsMade.hashCode +
      createdAt.hashCode +
      finishedAt.hashCode;

  factory FailedJob.fromJson(Map<String, dynamic> json) =>
      _$FailedJobFromJson(json);

  Map<String, dynamic> toJson() => _$FailedJobToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
