//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'audit_log_entry.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class AuditLogEntry {
  /// Returns a new [AuditLogEntry] instance.
  AuditLogEntry({
    required this.id,

    required this.actorType,

    this.actorId,

    this.actorEmail,

    required this.action,

    this.targetType,

    this.targetId,

    required this.metadata,

    this.ip,

    required this.createdAt,
  });

  @JsonKey(name: r'id', required: true, includeIfNull: false)
  final String id;

  /// `PLATFORM` is somebody who runs this platform, in the operations console: `actorId`, `actorEmail` and `ip` are missing then.
  @JsonKey(
    name: r'actorType',
    required: true,
    includeIfNull: false,
    unknownEnumValue: AuditLogEntryActorTypeEnum.unknownDefaultOpenApi,
  )
  final AuditLogEntryActorTypeEnum actorType;

  @JsonKey(name: r'actorId', required: false, includeIfNull: false)
  final String? actorId;

  @JsonKey(name: r'actorEmail', required: false, includeIfNull: false)
  final String? actorEmail;

  @JsonKey(name: r'action', required: true, includeIfNull: false)
  final String action;

  @JsonKey(name: r'targetType', required: false, includeIfNull: false)
  final String? targetType;

  /// Missing in the operations console when it is a conversation, which is the customer's own.
  @JsonKey(name: r'targetId', required: false, includeIfNull: false)
  final String? targetId;

  /// What was changed. Depends on the action.
  @JsonKey(name: r'metadata', required: true, includeIfNull: false)
  final Map<String, Object> metadata;

  @JsonKey(name: r'ip', required: false, includeIfNull: false)
  final String? ip;

  @JsonKey(name: r'createdAt', required: true, includeIfNull: false)
  final DateTime createdAt;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is AuditLogEntry &&
          other.id == id &&
          other.actorType == actorType &&
          other.actorId == actorId &&
          other.actorEmail == actorEmail &&
          other.action == action &&
          other.targetType == targetType &&
          other.targetId == targetId &&
          other.metadata == metadata &&
          other.ip == ip &&
          other.createdAt == createdAt;

  @override
  int get hashCode =>
      id.hashCode +
      actorType.hashCode +
      actorId.hashCode +
      actorEmail.hashCode +
      action.hashCode +
      targetType.hashCode +
      targetId.hashCode +
      metadata.hashCode +
      ip.hashCode +
      createdAt.hashCode;

  factory AuditLogEntry.fromJson(Map<String, dynamic> json) =>
      _$AuditLogEntryFromJson(json);

  Map<String, dynamic> toJson() => _$AuditLogEntryToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}

/// `PLATFORM` is somebody who runs this platform, in the operations console: `actorId`, `actorEmail` and `ip` are missing then.
enum AuditLogEntryActorTypeEnum {
  @JsonValue(r'USER')
  USER(r'USER'),
  @JsonValue(r'SYSTEM')
  SYSTEM(r'SYSTEM'),
  @JsonValue(r'PLATFORM')
  PLATFORM(r'PLATFORM'),
  @JsonValue(r'unknown_default_open_api')
  unknownDefaultOpenApi(r'unknown_default_open_api');

  const AuditLogEntryActorTypeEnum(this.value);

  final String value;

  @override
  String toString() => value;
}
