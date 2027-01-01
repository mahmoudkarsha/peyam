//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'queue_stats.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class QueueStats {
  /// Returns a new [QueueStats] instance.
  QueueStats({
    required this.name,

    required this.waiting,

    required this.active,

    required this.failed,

    required this.delayed,
  });

  /// Each kind of work has a queue of its own. New ones can be added at any time.
  @JsonKey(name: r'name', required: true, includeIfNull: false)
  final String name;

  @JsonKey(name: r'waiting', required: true, includeIfNull: false)
  final int waiting;

  @JsonKey(name: r'active', required: true, includeIfNull: false)
  final int active;

  @JsonKey(name: r'failed', required: true, includeIfNull: false)
  final int failed;

  @JsonKey(name: r'delayed', required: true, includeIfNull: false)
  final int delayed;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is QueueStats &&
          other.name == name &&
          other.waiting == waiting &&
          other.active == active &&
          other.failed == failed &&
          other.delayed == delayed;

  @override
  int get hashCode =>
      name.hashCode +
      waiting.hashCode +
      active.hashCode +
      failed.hashCode +
      delayed.hashCode;

  factory QueueStats.fromJson(Map<String, dynamic> json) =>
      _$QueueStatsFromJson(json);

  Map<String, dynamic> toJson() => _$QueueStatsToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
