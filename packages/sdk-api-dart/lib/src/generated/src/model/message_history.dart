//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/message.dart';
import 'package:json_annotation/json_annotation.dart';

part 'message_history.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class MessageHistory {
  /// Returns a new [MessageHistory] instance.
  MessageHistory({required this.items, required this.hasMore});

  /// By `number`, the lowest first.
  @JsonKey(name: r'items', required: true, includeIfNull: false)
  final List<Message> items;

  /// There are more in the direction that was asked for.
  @JsonKey(name: r'hasMore', required: true, includeIfNull: false)
  final bool hasMore;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is MessageHistory &&
          other.items == items &&
          other.hasMore == hasMore;

  @override
  int get hashCode => items.hashCode + hasMore.hashCode;

  factory MessageHistory.fromJson(Map<String, dynamic> json) =>
      _$MessageHistoryFromJson(json);

  Map<String, dynamic> toJson() => _$MessageHistoryToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
