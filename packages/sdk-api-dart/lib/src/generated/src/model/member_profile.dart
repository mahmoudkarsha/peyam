//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/member_role.dart';
import 'package:json_annotation/json_annotation.dart';

part 'member_profile.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class MemberProfile {
  /// Returns a new [MemberProfile] instance.
  MemberProfile({
    required this.userId,

    required this.name,

    this.handle,

    this.pictureFileId,

    required this.role,

    this.bio,

    required this.online,

    this.lastSeenAt,
  });

  @JsonKey(name: r'userId', required: true, includeIfNull: false)
  final String userId;

  /// Empty when the account was erased: the app shows its own text.
  @JsonKey(name: r'name', required: true, includeIfNull: false)
  final String name;

  @JsonKey(name: r'handle', required: false, includeIfNull: false)
  final String? handle;

  /// Load it from `getFileContent`. A new picture has a new ID, so a stored one never gets old.
  @JsonKey(name: r'pictureFileId', required: false, includeIfNull: false)
  final String? pictureFileId;

  @JsonKey(
    name: r'role',
    required: true,
    includeIfNull: false,
    unknownEnumValue: MemberRole.unknownDefaultOpenApi,
  )
  final MemberRole role;

  @JsonKey(name: r'bio', required: false, includeIfNull: false)
  final String? bio;

  @JsonKey(name: r'online', required: true, includeIfNull: false)
  final bool online;

  /// Missing while they are online, and when they never were.
  @JsonKey(name: r'lastSeenAt', required: false, includeIfNull: false)
  final DateTime? lastSeenAt;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is MemberProfile &&
          other.userId == userId &&
          other.name == name &&
          other.handle == handle &&
          other.pictureFileId == pictureFileId &&
          other.role == role &&
          other.bio == bio &&
          other.online == online &&
          other.lastSeenAt == lastSeenAt;

  @override
  int get hashCode =>
      userId.hashCode +
      name.hashCode +
      handle.hashCode +
      pictureFileId.hashCode +
      role.hashCode +
      bio.hashCode +
      online.hashCode +
      lastSeenAt.hashCode;

  factory MemberProfile.fromJson(Map<String, dynamic> json) =>
      _$MemberProfileFromJson(json);

  Map<String, dynamic> toJson() => _$MemberProfileToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
