//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/new_push_subscription_keys.dart';
import 'package:json_annotation/json_annotation.dart';

part 'new_push_subscription.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class NewPushSubscription {
  /// Returns a new [NewPushSubscription] instance.
  NewPushSubscription({required this.endpoint, required this.keys});

  @JsonKey(name: r'endpoint', required: true, includeIfNull: false)
  final String endpoint;

  @JsonKey(name: r'keys', required: true, includeIfNull: false)
  final NewPushSubscriptionKeys keys;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is NewPushSubscription &&
          other.endpoint == endpoint &&
          other.keys == keys;

  @override
  int get hashCode => endpoint.hashCode + keys.hashCode;

  factory NewPushSubscription.fromJson(Map<String, dynamic> json) =>
      _$NewPushSubscriptionFromJson(json);

  Map<String, dynamic> toJson() => _$NewPushSubscriptionToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
