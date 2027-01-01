//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'suspension.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class Suspension {
  /// Returns a new [Suspension] instance.
  Suspension({
    required this.organizationId,

    this.suspendedAt,

    this.suspendedReason,
  });

  @JsonKey(name: r'organizationId', required: true, includeIfNull: false)
  final String organizationId;

  /// Missing unless suspended.
  @JsonKey(name: r'suspendedAt', required: false, includeIfNull: false)
  final DateTime? suspendedAt;

  /// Missing unless nobody may use it: it is suspended, or its owner deleted it and its data waits for the removal.
  @JsonKey(name: r'suspendedReason', required: false, includeIfNull: false)
  final String? suspendedReason;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is Suspension &&
          other.organizationId == organizationId &&
          other.suspendedAt == suspendedAt &&
          other.suspendedReason == suspendedReason;

  @override
  int get hashCode =>
      organizationId.hashCode + suspendedAt.hashCode + suspendedReason.hashCode;

  factory Suspension.fromJson(Map<String, dynamic> json) =>
      _$SuspensionFromJson(json);

  Map<String, dynamic> toJson() => _$SuspensionToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
