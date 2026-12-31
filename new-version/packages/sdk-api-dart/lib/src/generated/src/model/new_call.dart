//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'new_call.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class NewCall {
  /// Returns a new [NewCall] instance.
  NewCall({required this.conversationId, required this.video});

  @JsonKey(name: r'conversationId', required: true, includeIfNull: false)
  final String conversationId;

  @JsonKey(name: r'video', required: true, includeIfNull: false)
  final bool video;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is NewCall &&
          other.conversationId == conversationId &&
          other.video == video;

  @override
  int get hashCode => conversationId.hashCode + video.hashCode;

  factory NewCall.fromJson(Map<String, dynamic> json) =>
      _$NewCallFromJson(json);

  Map<String, dynamic> toJson() => _$NewCallToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
