//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'my_member_profile_changes.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class MyMemberProfileChanges {
  /// Returns a new [MyMemberProfileChanges] instance.
  MyMemberProfileChanges({this.bio, this.pictureFileId});

  /// `null` removes it, and so does an empty text.
  @JsonKey(name: r'bio', required: false, includeIfNull: false)
  final String? bio;

  /// A `READY` file of your own with the purpose `MEMBER_PICTURE`. `null` removes the picture.
  @JsonKey(name: r'pictureFileId', required: false, includeIfNull: false)
  final String? pictureFileId;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is MyMemberProfileChanges &&
          other.bio == bio &&
          other.pictureFileId == pictureFileId;

  @override
  int get hashCode =>
      (bio == null ? 0 : bio.hashCode) +
      (pictureFileId == null ? 0 : pictureFileId.hashCode);

  factory MyMemberProfileChanges.fromJson(Map<String, dynamic> json) =>
      _$MyMemberProfileChangesFromJson(json);

  Map<String, dynamic> toJson() => _$MyMemberProfileChangesToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
