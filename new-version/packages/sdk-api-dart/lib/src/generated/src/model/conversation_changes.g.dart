// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'conversation_changes.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ConversationChanges _$ConversationChangesFromJson(Map<String, dynamic> json) =>
    $checkedCreate('ConversationChanges', json, ($checkedConvert) {
      final val = ConversationChanges(
        name: $checkedConvert('name', (v) => v as String?),
        pictureFileId: $checkedConvert('pictureFileId', (v) => v as String?),
      );
      return val;
    });

Map<String, dynamic> _$ConversationChangesToJson(
  ConversationChanges instance,
) => <String, dynamic>{
  'name': ?instance.name,
  'pictureFileId': ?instance.pictureFileId,
};
