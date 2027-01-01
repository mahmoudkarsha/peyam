//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'platform_audit_log_entry.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class PlatformAuditLogEntry {
  /// Returns a new [PlatformAuditLogEntry] instance.
  PlatformAuditLogEntry({
    required this.id,

    this.organizationId,

    required this.actorType,

    this.actorId,

    this.actorEmail,

    required this.action,

    this.targetType,

    this.targetId,

    this.metadata,

    this.ip,

    required this.createdAt,
  });

  @JsonKey(name: r'id', required: true, includeIfNull: false)
  final String id;

  /// Missing for entries of no organization.
  @JsonKey(name: r'organizationId', required: false, includeIfNull: false)
  final String? organizationId;

  @JsonKey(
    name: r'actorType',
    required: true,
    includeIfNull: false,
    unknownEnumValue: PlatformAuditLogEntryActorTypeEnum.unknownDefaultOpenApi,
  )
  final PlatformAuditLogEntryActorTypeEnum actorType;

  @JsonKey(name: r'actorId', required: false, includeIfNull: false)
  final String? actorId;

  @JsonKey(name: r'actorEmail', required: false, includeIfNull: false)
  final String? actorEmail;

  @JsonKey(name: r'action', required: true, includeIfNull: false)
  final String action;

  @JsonKey(name: r'targetType', required: false, includeIfNull: false)
  final String? targetType;

  @JsonKey(name: r'targetId', required: false, includeIfNull: false)
  final String? targetId;

  /// Only for what was done in the operations console. The rest is the customers' own data.
  @JsonKey(name: r'metadata', required: false, includeIfNull: false)
  final Map<String, Object>? metadata;

  @JsonKey(name: r'ip', required: false, includeIfNull: false)
  final String? ip;

  @JsonKey(name: r'createdAt', required: true, includeIfNull: false)
  final DateTime createdAt;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is PlatformAuditLogEntry &&
          other.id == id &&
          other.organizationId == organizationId &&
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
      organizationId.hashCode +
      actorType.hashCode +
      actorId.hashCode +
      actorEmail.hashCode +
      action.hashCode +
      targetType.hashCode +
      targetId.hashCode +
      metadata.hashCode +
      ip.hashCode +
      createdAt.hashCode;

  factory PlatformAuditLogEntry.fromJson(Map<String, dynamic> json) =>
      _$PlatformAuditLogEntryFromJson(json);

  Map<String, dynamic> toJson() => _$PlatformAuditLogEntryToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}

enum PlatformAuditLogEntryActorTypeEnum {
  @JsonValue(r'USER')
  USER(r'USER'),
  @JsonValue(r'SYSTEM')
  SYSTEM(r'SYSTEM'),
  @JsonValue(r'unknown_default_open_api')
  unknownDefaultOpenApi(r'unknown_default_open_api');

  const PlatformAuditLogEntryActorTypeEnum(this.value);

  final String value;

  @override
  String toString() => value;
}
