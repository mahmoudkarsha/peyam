//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'platform_limit.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class PlatformLimit {
  /// Returns a new [PlatformLimit] instance.
  PlatformLimit({
    required this.value,

    required this.defaultValue,

    required this.minimum,

    required this.maximum,

    required this.changed,
  });

  /// What counts now.
  @JsonKey(name: r'value', required: true, includeIfNull: false)
  final int value;

  @JsonKey(name: r'defaultValue', required: true, includeIfNull: false)
  final int defaultValue;

  @JsonKey(name: r'minimum', required: true, includeIfNull: false)
  final int minimum;

  @JsonKey(name: r'maximum', required: true, includeIfNull: false)
  final int maximum;

  /// Whether a super admin set it. If not, a later version may bring another default.
  @JsonKey(name: r'changed', required: true, includeIfNull: false)
  final bool changed;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is PlatformLimit &&
          other.value == value &&
          other.defaultValue == defaultValue &&
          other.minimum == minimum &&
          other.maximum == maximum &&
          other.changed == changed;

  @override
  int get hashCode =>
      value.hashCode +
      defaultValue.hashCode +
      minimum.hashCode +
      maximum.hashCode +
      changed.hashCode;

  factory PlatformLimit.fromJson(Map<String, dynamic> json) =>
      _$PlatformLimitFromJson(json);

  Map<String, dynamic> toJson() => _$PlatformLimitToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
