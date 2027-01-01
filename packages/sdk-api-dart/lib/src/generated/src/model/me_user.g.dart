// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'me_user.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MeUser _$MeUserFromJson(Map<String, dynamic> json) =>
    $checkedCreate('MeUser', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['id', 'email', 'name', 'locale']);
      final val = MeUser(
        id: $checkedConvert('id', (v) => v as String),
        email: $checkedConvert('email', (v) => v as String),
        name: $checkedConvert('name', (v) => v as String),
        locale: $checkedConvert('locale', (v) => v),
      );
      return val;
    });

Map<String, dynamic> _$MeUserToJson(MeUser instance) => <String, dynamic>{
  'id': instance.id,
  'email': instance.email,
  'name': instance.name,
  'locale': instance.locale,
};
