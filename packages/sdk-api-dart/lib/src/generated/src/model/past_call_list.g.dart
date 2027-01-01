// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'past_call_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PastCallList _$PastCallListFromJson(Map<String, dynamic> json) =>
    $checkedCreate('PastCallList', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['items']);
      final val = PastCallList(
        items: $checkedConvert(
          'items',
          (v) => (v as List<dynamic>)
              .map((e) => PastCall.fromJson(e as Map<String, dynamic>))
              .toList(),
        ),
        nextCursor: $checkedConvert('nextCursor', (v) => v as String?),
      );
      return val;
    });

Map<String, dynamic> _$PastCallListToJson(PastCallList instance) =>
    <String, dynamic>{
      'items': instance.items.map((e) => e.toJson()).toList(),
      'nextCursor': ?instance.nextCursor,
    };
