// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'new_call.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NewCall _$NewCallFromJson(Map<String, dynamic> json) =>
    $checkedCreate('NewCall', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['conversationId', 'video']);
      final val = NewCall(
        conversationId: $checkedConvert('conversationId', (v) => v as String),
        video: $checkedConvert('video', (v) => v as bool),
      );
      return val;
    });

Map<String, dynamic> _$NewCallToJson(NewCall instance) => <String, dynamic>{
  'conversationId': instance.conversationId,
  'video': instance.video,
};
