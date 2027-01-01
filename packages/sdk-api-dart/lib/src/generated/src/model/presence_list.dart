//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/presence.dart';
import 'package:json_annotation/json_annotation.dart';

part 'presence_list.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class PresenceList {
  /// Returns a new [PresenceList] instance.
  PresenceList({required this.items});

  @JsonKey(name: r'items', required: true, includeIfNull: false)
  final List<Presence> items;

  @override
  bool operator ==(Object other) =>
      identical(this, other) || other is PresenceList && other.items == items;

  @override
  int get hashCode => items.hashCode;

  factory PresenceList.fromJson(Map<String, dynamic> json) =>
      _$PresenceListFromJson(json);

  Map<String, dynamic> toJson() => _$PresenceListToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
