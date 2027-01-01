//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/platform_audit_log_entry.dart';
import 'package:json_annotation/json_annotation.dart';

part 'platform_audit_log_entry_list.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class PlatformAuditLogEntryList {
  /// Returns a new [PlatformAuditLogEntryList] instance.
  PlatformAuditLogEntryList({required this.items, this.nextCursor});

  @JsonKey(name: r'items', required: true, includeIfNull: false)
  final List<PlatformAuditLogEntry> items;

  /// Missing on the last page.
  @JsonKey(name: r'nextCursor', required: false, includeIfNull: false)
  final String? nextCursor;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is PlatformAuditLogEntryList &&
          other.items == items &&
          other.nextCursor == nextCursor;

  @override
  int get hashCode => items.hashCode + nextCursor.hashCode;

  factory PlatformAuditLogEntryList.fromJson(Map<String, dynamic> json) =>
      _$PlatformAuditLogEntryListFromJson(json);

  Map<String, dynamic> toJson() => _$PlatformAuditLogEntryListToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
