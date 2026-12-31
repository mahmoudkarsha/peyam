// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'recording_access_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RecordingAccessList _$RecordingAccessListFromJson(Map<String, dynamic> json) =>
    $checkedCreate('RecordingAccessList', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['items']);
      final val = RecordingAccessList(
        items: $checkedConvert(
          'items',
          (v) => (v as List<dynamic>)
              .map((e) => RecordingAccess.fromJson(e as Map<String, dynamic>))
              .toList(),
        ),
        nextCursor: $checkedConvert('nextCursor', (v) => v as String?),
      );
      return val;
    });

Map<String, dynamic> _$RecordingAccessListToJson(
  RecordingAccessList instance,
) => <String, dynamic>{
  'items': instance.items.map((e) => e.toJson()).toList(),
  'nextCursor': ?instance.nextCursor,
};
