// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'conversation_member_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ConversationMemberList _$ConversationMemberListFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('ConversationMemberList', json, ($checkedConvert) {
  $checkKeys(json, requiredKeys: const ['items']);
  final val = ConversationMemberList(
    items: $checkedConvert(
      'items',
      (v) => (v as List<dynamic>)
          .map((e) => ConversationMember.fromJson(e as Map<String, dynamic>))
          .toList(),
    ),
    nextCursor: $checkedConvert('nextCursor', (v) => v as String?),
  );
  return val;
});

Map<String, dynamic> _$ConversationMemberListToJson(
  ConversationMemberList instance,
) => <String, dynamic>{
  'items': instance.items.map((e) => e.toJson()).toList(),
  'nextCursor': ?instance.nextCursor,
};
