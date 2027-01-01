//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'extra_limits.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class ExtraLimits {
  /// Returns a new [ExtraLimits] instance.
  ExtraLimits({this.members, this.storageBytes, this.recording});

  // minimum: 1
  // maximum: 1000000
  @JsonKey(name: r'members', required: false, includeIfNull: false)
  final int? members;

  // minimum: 1
  // maximum: 1000000000000000
  @JsonKey(name: r'storageBytes', required: false, includeIfNull: false)
  final int? storageBytes;

  @JsonKey(name: r'recording', required: false, includeIfNull: false)
  final bool? recording;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ExtraLimits &&
          other.members == members &&
          other.storageBytes == storageBytes &&
          other.recording == recording;

  @override
  int get hashCode =>
      (members == null ? 0 : members.hashCode) +
      (storageBytes == null ? 0 : storageBytes.hashCode) +
      recording.hashCode;

  factory ExtraLimits.fromJson(Map<String, dynamic> json) =>
      _$ExtraLimitsFromJson(json);

  Map<String, dynamic> toJson() => _$ExtraLimitsToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
