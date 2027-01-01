// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'ban.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Ban _$BanFromJson(Map<String, dynamic> json) =>
    $checkedCreate('Ban', json, ($checkedConvert) {
      final val = Ban(
        reason: $checkedConvert('reason', (v) => v as String?),
        expiresInSeconds: $checkedConvert(
          'expiresInSeconds',
          (v) => (v as num?)?.toInt(),
        ),
      );
      return val;
    });

Map<String, dynamic> _$BanToJson(Ban instance) => <String, dynamic>{
  'reason': ?instance.reason,
  'expiresInSeconds': ?instance.expiresInSeconds,
};
