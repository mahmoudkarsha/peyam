//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/conversation_role.dart';
import 'package:sdk_api/src/generated/src/model/message.dart';
import 'package:sdk_api/src/generated/src/model/conversation_type.dart';
import 'package:sdk_api/src/generated/src/model/person.dart';
import 'package:json_annotation/json_annotation.dart';

part 'conversation.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class Conversation {
  /// Returns a new [Conversation] instance.
  Conversation({
    required this.id,

    required this.type,

    this.name,

    this.pictureFileId,

    this.otherMember,

    this.createdByUserId,

    required this.myRole,

    required this.memberCount,

    required this.lastNumber,

    this.lastMessage,

    required this.unreadCount,

    required this.myDeliveredNumber,

    required this.myReadNumber,

    this.deliveredToAllNumber,

    this.readByAllNumber,

    required this.lastActivityAt,

    required this.createdAt,
  });

  @JsonKey(name: r'id', required: true, includeIfNull: false)
  final String id;

  @JsonKey(
    name: r'type',
    required: true,
    includeIfNull: false,
    unknownEnumValue: ConversationType.unknownDefaultOpenApi,
  )
  final ConversationType type;

  /// Missing with `DIRECT`: take the name of `otherMember`.
  @JsonKey(name: r'name', required: false, includeIfNull: false)
  final String? name;

  /// Of the group or channel. Load it from `getFileContent`.
  @JsonKey(name: r'pictureFileId', required: false, includeIfNull: false)
  final String? pictureFileId;

  /// Only with `DIRECT`. They stay here when they leave the organization.
  @JsonKey(name: r'otherMember', required: false, includeIfNull: false)
  final Person? otherMember;

  @JsonKey(name: r'createdByUserId', required: false, includeIfNull: false)
  final String? createdByUserId;

  @JsonKey(
    name: r'myRole',
    required: true,
    includeIfNull: false,
    unknownEnumValue: ConversationRole.unknownDefaultOpenApi,
  )
  final ConversationRole myRole;

  @JsonKey(name: r'memberCount', required: true, includeIfNull: false)
  final int memberCount;

  /// The number of the newest message. `0` when there is none.
  @JsonKey(name: r'lastNumber', required: true, includeIfNull: false)
  final int lastNumber;

  /// Missing when there is none that this person may see.
  @JsonKey(name: r'lastMessage', required: false, includeIfNull: false)
  final Message? lastMessage;

  @JsonKey(name: r'unreadCount', required: true, includeIfNull: false)
  final int unreadCount;

  @JsonKey(name: r'myDeliveredNumber', required: true, includeIfNull: false)
  final int myDeliveredNumber;

  @JsonKey(name: r'myReadNumber', required: true, includeIfNull: false)
  final int myReadNumber;

  /// All others got the messages up to this one. Missing with more than 256 members.
  @JsonKey(name: r'deliveredToAllNumber', required: false, includeIfNull: false)
  final int? deliveredToAllNumber;

  /// All others read the messages up to this one. Missing with more than 256 members.
  @JsonKey(name: r'readByAllNumber', required: false, includeIfNull: false)
  final int? readByAllNumber;

  /// The time of the last message, or when the conversation was made. Lists are sorted by it.
  @JsonKey(name: r'lastActivityAt', required: true, includeIfNull: false)
  final DateTime lastActivityAt;

  @JsonKey(name: r'createdAt', required: true, includeIfNull: false)
  final DateTime createdAt;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is Conversation &&
          other.id == id &&
          other.type == type &&
          other.name == name &&
          other.pictureFileId == pictureFileId &&
          other.otherMember == otherMember &&
          other.createdByUserId == createdByUserId &&
          other.myRole == myRole &&
          other.memberCount == memberCount &&
          other.lastNumber == lastNumber &&
          other.lastMessage == lastMessage &&
          other.unreadCount == unreadCount &&
          other.myDeliveredNumber == myDeliveredNumber &&
          other.myReadNumber == myReadNumber &&
          other.deliveredToAllNumber == deliveredToAllNumber &&
          other.readByAllNumber == readByAllNumber &&
          other.lastActivityAt == lastActivityAt &&
          other.createdAt == createdAt;

  @override
  int get hashCode =>
      id.hashCode +
      type.hashCode +
      name.hashCode +
      pictureFileId.hashCode +
      otherMember.hashCode +
      createdByUserId.hashCode +
      myRole.hashCode +
      memberCount.hashCode +
      lastNumber.hashCode +
      lastMessage.hashCode +
      unreadCount.hashCode +
      myDeliveredNumber.hashCode +
      myReadNumber.hashCode +
      deliveredToAllNumber.hashCode +
      readByAllNumber.hashCode +
      lastActivityAt.hashCode +
      createdAt.hashCode;

  factory Conversation.fromJson(Map<String, dynamic> json) =>
      _$ConversationFromJson(json);

  Map<String, dynamic> toJson() => _$ConversationToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
