// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'organization_overview.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OrganizationOverview _$OrganizationOverviewFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('OrganizationOverview', json, ($checkedConvert) {
  $checkKeys(
    json,
    requiredKeys: const [
      'memberCount',
      'onlineMemberCount',
      'conversationCount',
      'messageCountLastDay',
      'storage',
    ],
  );
  final val = OrganizationOverview(
    memberCount: $checkedConvert('memberCount', (v) => (v as num).toInt()),
    onlineMemberCount: $checkedConvert(
      'onlineMemberCount',
      (v) => (v as num).toInt(),
    ),
    conversationCount: $checkedConvert(
      'conversationCount',
      (v) => (v as num).toInt(),
    ),
    messageCountLastDay: $checkedConvert(
      'messageCountLastDay',
      (v) => (v as num).toInt(),
    ),
    storage: $checkedConvert(
      'storage',
      (v) => OrganizationStorage.fromJson(v as Map<String, dynamic>),
    ),
  );
  return val;
});

Map<String, dynamic> _$OrganizationOverviewToJson(
  OrganizationOverview instance,
) => <String, dynamic>{
  'memberCount': instance.memberCount,
  'onlineMemberCount': instance.onlineMemberCount,
  'conversationCount': instance.conversationCount,
  'messageCountLastDay': instance.messageCountLastDay,
  'storage': instance.storage.toJson(),
};
