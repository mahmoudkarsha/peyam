//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'recording_link.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class RecordingLink {
  /// Returns a new [RecordingLink] instance.
  RecordingLink({required this.url, required this.expiresAt});

  /// Plays with ranges, or saves the file. Never stored or logged.
  @JsonKey(name: r'url', required: true, includeIfNull: false)
  final String url;

  /// After 5 minutes for `PLAY`, and after one for `DOWNLOAD`. A player that needs longer asks for a new link.
  @JsonKey(name: r'expiresAt', required: true, includeIfNull: false)
  final DateTime expiresAt;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is RecordingLink &&
          other.url == url &&
          other.expiresAt == expiresAt;

  @override
  int get hashCode => url.hashCode + expiresAt.hashCode;

  factory RecordingLink.fromJson(Map<String, dynamic> json) =>
      _$RecordingLinkFromJson(json);

  Map<String, dynamic> toJson() => _$RecordingLinkToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
