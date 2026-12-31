// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'call_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CallList _$CallListFromJson(Map<String, dynamic> json) =>
    $checkedCreate('CallList', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['items']);
      final val = CallList(
        items: $checkedConvert(
          'items',
          (v) => (v as List<dynamic>)
              .map((e) => Call.fromJson(e as Map<String, dynamic>))
              .toList(),
        ),
        nextCursor: $checkedConvert('nextCursor', (v) => v as String?),
      );
      return val;
    });

Map<String, dynamic> _$CallListToJson(CallList instance) => <String, dynamic>{
  'items': instance.items.map((e) => e.toJson()).toList(),
  'nextCursor': ?instance.nextCursor,
};
