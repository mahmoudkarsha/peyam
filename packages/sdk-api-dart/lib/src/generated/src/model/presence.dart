//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'presence.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class Presence {
  /// Returns a new [Presence] instance.
  Presence({required this.userId, required this.online, this.lastSeenAt});

  @JsonKey(name: r'userId', required: true, includeIfNull: false)
  final String userId;

  @JsonKey(name: r'online', required: true, includeIfNull: false)
  final bool online;

  /// Missing while they are online, and when they never were.
  @JsonKey(name: r'lastSeenAt', required: false, includeIfNull: false)
  final DateTime? lastSeenAt;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is Presence &&
          other.userId == userId &&
          other.online == online &&
          other.lastSeenAt == lastSeenAt;

  @override
  int get hashCode => userId.hashCode + online.hashCode + lastSeenAt.hashCode;

  factory Presence.fromJson(Map<String, dynamic> json) =>
      _$PresenceFromJson(json);

  Map<String, dynamic> toJson() => _$PresenceToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
