// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'change_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ChangeList _$ChangeListFromJson(Map<String, dynamic> json) =>
    $checkedCreate('ChangeList', json, ($checkedConvert) {
      $checkKeys(
        json,
        requiredKeys: const [
          'conversations',
          'messages',
          'removedConversationIds',
          'nextCursor',
          'hasMore',
        ],
      );
      final val = ChangeList(
        conversations: $checkedConvert(
          'conversations',
          (v) => (v as List<dynamic>)
              .map((e) => Conversation.fromJson(e as Map<String, dynamic>))
              .toList(),
        ),
        messages: $checkedConvert(
          'messages',
          (v) => (v as List<dynamic>)
              .map((e) => Message.fromJson(e as Map<String, dynamic>))
              .toList(),
        ),
        removedConversationIds: $checkedConvert(
          'removedConversationIds',
          (v) => (v as List<dynamic>).map((e) => e as String).toList(),
        ),
        nextCursor: $checkedConvert('nextCursor', (v) => v as String),
        hasMore: $checkedConvert('hasMore', (v) => v as bool),
      );
      return val;
    });

Map<String, dynamic> _$ChangeListToJson(ChangeList instance) =>
    <String, dynamic>{
      'conversations': instance.conversations.map((e) => e.toJson()).toList(),
      'messages': instance.messages.map((e) => e.toJson()).toList(),
      'removedConversationIds': instance.removedConversationIds,
      'nextCursor': instance.nextCursor,
      'hasMore': instance.hasMore,
    };
