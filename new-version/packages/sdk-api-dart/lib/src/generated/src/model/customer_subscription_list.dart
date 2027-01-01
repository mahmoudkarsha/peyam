//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/customer_subscription.dart';
import 'package:json_annotation/json_annotation.dart';

part 'customer_subscription_list.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class CustomerSubscriptionList {
  /// Returns a new [CustomerSubscriptionList] instance.
  CustomerSubscriptionList({required this.items, this.nextCursor});

  @JsonKey(name: r'items', required: true, includeIfNull: false)
  final List<CustomerSubscription> items;

  /// Missing on the last page.
  @JsonKey(name: r'nextCursor', required: false, includeIfNull: false)
  final String? nextCursor;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is CustomerSubscriptionList &&
          other.items == items &&
          other.nextCursor == nextCursor;

  @override
  int get hashCode => items.hashCode + nextCursor.hashCode;

  factory CustomerSubscriptionList.fromJson(Map<String, dynamic> json) =>
      _$CustomerSubscriptionListFromJson(json);

  Map<String, dynamic> toJson() => _$CustomerSubscriptionListToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
