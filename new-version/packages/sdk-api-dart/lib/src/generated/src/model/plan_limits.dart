//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'plan_limits.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class PlanLimits {
  /// Returns a new [PlanLimits] instance.
  PlanLimits({
    required this.members,

    required this.storageBytes,

    required this.recording,
  });

  /// People in all organizations of the customer together. `null` is unlimited.
  // minimum: 1
  // maximum: 1000000
  @JsonKey(name: r'members', required: true, includeIfNull: true)
  final int? members;

  /// Files, pictures and recordings together. `null` is unlimited.
  // minimum: 1
  // maximum: 1000000000000000
  @JsonKey(name: r'storageBytes', required: true, includeIfNull: true)
  final int? storageBytes;

  /// Whether owners can switch recording on.
  @JsonKey(name: r'recording', required: true, includeIfNull: false)
  final bool recording;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is PlanLimits &&
          other.members == members &&
          other.storageBytes == storageBytes &&
          other.recording == recording;

  @override
  int get hashCode =>
      (members == null ? 0 : members.hashCode) +
      (storageBytes == null ? 0 : storageBytes.hashCode) +
      recording.hashCode;

  factory PlanLimits.fromJson(Map<String, dynamic> json) =>
      _$PlanLimitsFromJson(json);

  Map<String, dynamic> toJson() => _$PlanLimitsToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
