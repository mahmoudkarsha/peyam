//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'new_push_subscription_keys.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class NewPushSubscriptionKeys {
  /// Returns a new [NewPushSubscriptionKeys] instance.
  NewPushSubscriptionKeys({required this.p256dh, required this.auth});

  @JsonKey(name: r'p256dh', required: true, includeIfNull: false)
  final String p256dh;

  @JsonKey(name: r'auth', required: true, includeIfNull: false)
  final String auth;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is NewPushSubscriptionKeys &&
          other.p256dh == p256dh &&
          other.auth == auth;

  @override
  int get hashCode => p256dh.hashCode + auth.hashCode;

  factory NewPushSubscriptionKeys.fromJson(Map<String, dynamic> json) =>
      _$NewPushSubscriptionKeysFromJson(json);

  Map<String, dynamic> toJson() => _$NewPushSubscriptionKeysToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
