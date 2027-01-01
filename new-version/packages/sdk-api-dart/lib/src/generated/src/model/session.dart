//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'session.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class Session {
  /// Returns a new [Session] instance.
  Session({
    required this.id,

    required this.current,

    this.userAgent,

    this.ipAddress,

    required this.createdAt,

    required this.updatedAt,
  });

  @JsonKey(name: r'id', required: true, includeIfNull: false)
  final String id;

  @JsonKey(name: r'current', required: true, includeIfNull: false)
  final bool current;

  @JsonKey(name: r'userAgent', required: false, includeIfNull: false)
  final String? userAgent;

  @JsonKey(name: r'ipAddress', required: false, includeIfNull: false)
  final String? ipAddress;

  @JsonKey(name: r'createdAt', required: true, includeIfNull: false)
  final DateTime createdAt;

  @JsonKey(name: r'updatedAt', required: true, includeIfNull: false)
  final DateTime updatedAt;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is Session &&
          other.id == id &&
          other.current == current &&
          other.userAgent == userAgent &&
          other.ipAddress == ipAddress &&
          other.createdAt == createdAt &&
          other.updatedAt == updatedAt;

  @override
  int get hashCode =>
      id.hashCode +
      current.hashCode +
      userAgent.hashCode +
      ipAddress.hashCode +
      createdAt.hashCode +
      updatedAt.hashCode;

  factory Session.fromJson(Map<String, dynamic> json) =>
      _$SessionFromJson(json);

  Map<String, dynamic> toJson() => _$SessionToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
