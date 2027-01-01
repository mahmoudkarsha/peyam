// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'member_profile_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MemberProfileList _$MemberProfileListFromJson(Map<String, dynamic> json) =>
    $checkedCreate('MemberProfileList', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['items']);
      final val = MemberProfileList(
        items: $checkedConvert(
          'items',
          (v) => (v as List<dynamic>)
              .map((e) => MemberProfile.fromJson(e as Map<String, dynamic>))
              .toList(),
        ),
        nextCursor: $checkedConvert('nextCursor', (v) => v as String?),
      );
      return val;
    });

Map<String, dynamic> _$MemberProfileListToJson(MemberProfileList instance) =>
    <String, dynamic>{
      'items': instance.items.map((e) => e.toJson()).toList(),
      'nextCursor': ?instance.nextCursor,
    };
