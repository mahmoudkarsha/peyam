//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/call_source.dart';
import 'package:json_annotation/json_annotation.dart';

part 'call_mute.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class CallMute {
  /// Returns a new [CallMute] instance.
  CallMute({required this.userId, required this.source_});

  @JsonKey(name: r'userId', required: true, includeIfNull: false)
  final String userId;

  @JsonKey(
    name: r'source',
    required: true,
    includeIfNull: false,
    unknownEnumValue: CallSource.unknownDefaultOpenApi,
  )
  final CallSource source_;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is CallMute && other.userId == userId && other.source_ == source_;

  @override
  int get hashCode => userId.hashCode + source_.hashCode;

  factory CallMute.fromJson(Map<String, dynamic> json) =>
      _$CallMuteFromJson(json);

  Map<String, dynamic> toJson() => _$CallMuteToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
