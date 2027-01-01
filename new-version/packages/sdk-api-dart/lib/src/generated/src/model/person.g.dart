// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'person.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Person _$PersonFromJson(Map<String, dynamic> json) =>
    $checkedCreate('Person', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['userId', 'name']);
      final val = Person(
        userId: $checkedConvert('userId', (v) => v as String),
        name: $checkedConvert('name', (v) => v as String),
        handle: $checkedConvert('handle', (v) => v as String?),
        pictureFileId: $checkedConvert('pictureFileId', (v) => v as String?),
      );
      return val;
    });

Map<String, dynamic> _$PersonToJson(Person instance) => <String, dynamic>{
  'userId': instance.userId,
  'name': instance.name,
  'handle': ?instance.handle,
  'pictureFileId': ?instance.pictureFileId,
};
