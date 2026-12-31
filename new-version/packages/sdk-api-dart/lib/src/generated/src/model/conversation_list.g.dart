// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'conversation_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ConversationList _$ConversationListFromJson(Map<String, dynamic> json) =>
    $checkedCreate('ConversationList', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['items', 'changesCursor']);
      final val = ConversationList(
        items: $checkedConvert(
          'items',
          (v) => (v as List<dynamic>)
              .map((e) => Conversation.fromJson(e as Map<String, dynamic>))
              .toList(),
        ),
        nextCursor: $checkedConvert('nextCursor', (v) => v as String?),
        changesCursor: $checkedConvert('changesCursor', (v) => v as String),
      );
      return val;
    });

Map<String, dynamic> _$ConversationListToJson(ConversationList instance) =>
    <String, dynamic>{
      'items': instance.items.map((e) => e.toJson()).toList(),
      'nextCursor': ?instance.nextCursor,
      'changesCursor': instance.changesCursor,
    };
