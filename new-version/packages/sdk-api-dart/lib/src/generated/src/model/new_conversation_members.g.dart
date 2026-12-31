// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'new_conversation_members.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NewConversationMembers _$NewConversationMembersFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('NewConversationMembers', json, ($checkedConvert) {
  $checkKeys(json, requiredKeys: const ['userIds']);
  final val = NewConversationMembers(
    userIds: $checkedConvert(
      'userIds',
      (v) => (v as List<dynamic>).map((e) => e as String).toSet(),
    ),
  );
  return val;
});

Map<String, dynamic> _$NewConversationMembersToJson(
  NewConversationMembers instance,
) => <String, dynamic>{'userIds': instance.userIds.toList()};
