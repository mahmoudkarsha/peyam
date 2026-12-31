//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/organization_export_record_organization.dart';
import 'package:sdk_api/src/generated/src/model/exported_conversation.dart';
import 'package:sdk_api/src/generated/src/model/export_record_kind.dart';
import 'package:sdk_api/src/generated/src/model/message.dart';
import 'package:sdk_api/src/generated/src/model/member.dart';
import 'package:json_annotation/json_annotation.dart';

part 'organization_export_record.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class OrganizationExportRecord {
  /// Returns a new [OrganizationExportRecord] instance.
  OrganizationExportRecord({
    required this.kind,

    this.organization,

    this.member,

    this.conversation,

    this.message,
  });

  @JsonKey(
    name: r'kind',
    required: true,
    includeIfNull: false,
    unknownEnumValue: ExportRecordKind.unknownDefaultOpenApi,
  )
  final ExportRecordKind kind;

  @JsonKey(name: r'organization', required: false, includeIfNull: false)
  final OrganizationExportRecordOrganization? organization;

  @JsonKey(name: r'member', required: false, includeIfNull: false)
  final Member? member;

  @JsonKey(name: r'conversation', required: false, includeIfNull: false)
  final ExportedConversation? conversation;

  @JsonKey(name: r'message', required: false, includeIfNull: false)
  final Message? message;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is OrganizationExportRecord &&
          other.kind == kind &&
          other.organization == organization &&
          other.member == member &&
          other.conversation == conversation &&
          other.message == message;

  @override
  int get hashCode =>
      kind.hashCode +
      organization.hashCode +
      member.hashCode +
      conversation.hashCode +
      message.hashCode;

  factory OrganizationExportRecord.fromJson(Map<String, dynamic> json) =>
      _$OrganizationExportRecordFromJson(json);

  Map<String, dynamic> toJson() => _$OrganizationExportRecordToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
