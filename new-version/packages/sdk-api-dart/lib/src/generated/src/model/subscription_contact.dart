//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'subscription_contact.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class SubscriptionContact {
  /// Returns a new [SubscriptionContact] instance.
  SubscriptionContact({this.email, this.phone});

  @JsonKey(name: r'email', required: false, includeIfNull: false)
  final String? email;

  @JsonKey(name: r'phone', required: false, includeIfNull: false)
  final String? phone;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is SubscriptionContact &&
          other.email == email &&
          other.phone == phone;

  @override
  int get hashCode => email.hashCode + phone.hashCode;

  factory SubscriptionContact.fromJson(Map<String, dynamic> json) =>
      _$SubscriptionContactFromJson(json);

  Map<String, dynamic> toJson() => _$SubscriptionContactToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
