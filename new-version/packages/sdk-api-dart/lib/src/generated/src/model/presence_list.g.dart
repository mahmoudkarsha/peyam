// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'presence_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PresenceList _$PresenceListFromJson(Map<String, dynamic> json) =>
    $checkedCreate('PresenceList', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['items']);
      final val = PresenceList(
        items: $checkedConvert(
          'items',
          (v) => (v as List<dynamic>)
              .map((e) => Presence.fromJson(e as Map<String, dynamic>))
              .toList(),
        ),
      );
      return val;
    });

Map<String, dynamic> _$PresenceListToJson(PresenceList instance) =>
    <String, dynamic>{'items': instance.items.map((e) => e.toJson()).toList()};
