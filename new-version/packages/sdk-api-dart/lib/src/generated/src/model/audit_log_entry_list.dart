//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/audit_log_entry.dart';
import 'package:json_annotation/json_annotation.dart';

part 'audit_log_entry_list.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class AuditLogEntryList {
  /// Returns a new [AuditLogEntryList] instance.
  AuditLogEntryList({required this.items, this.nextCursor});

  @JsonKey(name: r'items', required: true, includeIfNull: false)
  final List<AuditLogEntry> items;

  /// Missing on the last page.
  @JsonKey(name: r'nextCursor', required: false, includeIfNull: false)
  final String? nextCursor;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is AuditLogEntryList &&
          other.items == items &&
          other.nextCursor == nextCursor;

  @override
  int get hashCode => items.hashCode + nextCursor.hashCode;

  factory AuditLogEntryList.fromJson(Map<String, dynamic> json) =>
      _$AuditLogEntryListFromJson(json);

  Map<String, dynamic> toJson() => _$AuditLogEntryListToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
