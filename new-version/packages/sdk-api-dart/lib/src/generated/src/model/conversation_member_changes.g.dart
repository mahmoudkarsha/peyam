// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'conversation_member_changes.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ConversationMemberChanges _$ConversationMemberChangesFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('ConversationMemberChanges', json, ($checkedConvert) {
  $checkKeys(json, requiredKeys: const ['role']);
  final val = ConversationMemberChanges(
    role: $checkedConvert(
      'role',
      (v) => $enumDecode(
        _$ConversationRoleEnumMap,
        v,
        unknownValue: ConversationRole.unknownDefaultOpenApi,
      ),
    ),
  );
  return val;
});

Map<String, dynamic> _$ConversationMemberChangesToJson(
  ConversationMemberChanges instance,
) => <String, dynamic>{'role': _$ConversationRoleEnumMap[instance.role]!};

const _$ConversationRoleEnumMap = {
  ConversationRole.ADMIN: 'ADMIN',
  ConversationRole.MEMBER: 'MEMBER',
  ConversationRole.unknownDefaultOpenApi: 'unknown_default_open_api',
};
