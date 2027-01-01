// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'me_changes.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MeChanges _$MeChangesFromJson(Map<String, dynamic> json) =>
    $checkedCreate('MeChanges', json, ($checkedConvert) {
      final val = MeChanges(
        name: $checkedConvert('name', (v) => v as String?),
        locale: $checkedConvert('locale', (v) => v),
      );
      return val;
    });

Map<String, dynamic> _$MeChangesToJson(MeChanges instance) => <String, dynamic>{
  'name': ?instance.name,
  'locale': ?instance.locale,
};
