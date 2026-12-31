// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'recording_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RecordingList _$RecordingListFromJson(Map<String, dynamic> json) =>
    $checkedCreate('RecordingList', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['items']);
      final val = RecordingList(
        items: $checkedConvert(
          'items',
          (v) => (v as List<dynamic>)
              .map((e) => Recording.fromJson(e as Map<String, dynamic>))
              .toList(),
        ),
        nextCursor: $checkedConvert('nextCursor', (v) => v as String?),
      );
      return val;
    });

Map<String, dynamic> _$RecordingListToJson(RecordingList instance) =>
    <String, dynamic>{
      'items': instance.items.map((e) => e.toJson()).toList(),
      'nextCursor': ?instance.nextCursor,
    };
