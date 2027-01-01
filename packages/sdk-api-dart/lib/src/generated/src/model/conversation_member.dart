//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/conversation_role.dart';
import 'package:json_annotation/json_annotation.dart';

part 'conversation_member.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class ConversationMember {
  /// Returns a new [ConversationMember] instance.
  ConversationMember({
    required this.userId,

    required this.name,

    this.handle,

    this.pictureFileId,

    required this.role,

    this.deliveredNumber,

    this.readNumber,

    required this.joinedAt,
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
    unknownEnumValue: ConversationRole.unknownDefaultOpenApi,
  )
  final ConversationRole role;

  @JsonKey(name: r'deliveredNumber', required: false, includeIfNull: false)
  final int? deliveredNumber;

  @JsonKey(name: r'readNumber', required: false, includeIfNull: false)
  final int? readNumber;

  @JsonKey(name: r'joinedAt', required: true, includeIfNull: false)
  final DateTime joinedAt;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ConversationMember &&
          other.userId == userId &&
          other.name == name &&
          other.handle == handle &&
          other.pictureFileId == pictureFileId &&
          other.role == role &&
          other.deliveredNumber == deliveredNumber &&
          other.readNumber == readNumber &&
          other.joinedAt == joinedAt;

  @override
  int get hashCode =>
      userId.hashCode +
      name.hashCode +
      handle.hashCode +
      pictureFileId.hashCode +
      role.hashCode +
      deliveredNumber.hashCode +
      readNumber.hashCode +
      joinedAt.hashCode;

  factory ConversationMember.fromJson(Map<String, dynamic> json) =>
      _$ConversationMemberFromJson(json);

  Map<String, dynamic> toJson() => _$ConversationMemberToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
