// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'message_changes.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MessageChanges _$MessageChangesFromJson(Map<String, dynamic> json) =>
    $checkedCreate('MessageChanges', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['text']);
      final val = MessageChanges(
        text: $checkedConvert('text', (v) => v as String),
      );
      return val;
    });

Map<String, dynamic> _$MessageChangesToJson(MessageChanges instance) =>
    <String, dynamic>{'text': instance.text};
