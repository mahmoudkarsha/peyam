// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'my_member_profile_changes.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MyMemberProfileChanges _$MyMemberProfileChangesFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('MyMemberProfileChanges', json, ($checkedConvert) {
  final val = MyMemberProfileChanges(
    bio: $checkedConvert('bio', (v) => v as String?),
    pictureFileId: $checkedConvert('pictureFileId', (v) => v as String?),
  );
  return val;
});

Map<String, dynamic> _$MyMemberProfileChangesToJson(
  MyMemberProfileChanges instance,
) => <String, dynamic>{
  'bio': ?instance.bio,
  'pictureFileId': ?instance.pictureFileId,
};
