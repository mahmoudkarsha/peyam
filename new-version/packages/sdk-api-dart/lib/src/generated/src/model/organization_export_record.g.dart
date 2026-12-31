// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'organization_export_record.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OrganizationExportRecord _$OrganizationExportRecordFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('OrganizationExportRecord', json, ($checkedConvert) {
  $checkKeys(json, requiredKeys: const ['kind']);
  final val = OrganizationExportRecord(
    kind: $checkedConvert(
      'kind',
      (v) => $enumDecode(
        _$ExportRecordKindEnumMap,
        v,
        unknownValue: ExportRecordKind.unknownDefaultOpenApi,
      ),
    ),
    organization: $checkedConvert(
      'organization',
      (v) => v == null
          ? null
          : OrganizationExportRecordOrganization.fromJson(
              v as Map<String, dynamic>,
            ),
    ),
    member: $checkedConvert(
      'member',
      (v) => v == null ? null : Member.fromJson(v as Map<String, dynamic>),
    ),
    conversation: $checkedConvert(
      'conversation',
      (v) => v == null
          ? null
          : ExportedConversation.fromJson(v as Map<String, dynamic>),
    ),
    message: $checkedConvert(
      'message',
      (v) => v == null ? null : Message.fromJson(v as Map<String, dynamic>),
    ),
  );
  return val;
});

Map<String, dynamic> _$OrganizationExportRecordToJson(
  OrganizationExportRecord instance,
) => <String, dynamic>{
  'kind': _$ExportRecordKindEnumMap[instance.kind]!,
  'organization': ?instance.organization?.toJson(),
  'member': ?instance.member?.toJson(),
  'conversation': ?instance.conversation?.toJson(),
  'message': ?instance.message?.toJson(),
};

const _$ExportRecordKindEnumMap = {
  ExportRecordKind.ORGANIZATION: 'ORGANIZATION',
  ExportRecordKind.MEMBER: 'MEMBER',
  ExportRecordKind.CONVERSATION: 'CONVERSATION',
  ExportRecordKind.MESSAGE: 'MESSAGE',
  ExportRecordKind.END: 'END',
  ExportRecordKind.unknownDefaultOpenApi: 'unknown_default_open_api',
};
