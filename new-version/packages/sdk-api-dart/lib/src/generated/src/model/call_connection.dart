//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/media_server_access.dart';
import 'package:sdk_api/src/generated/src/model/call_route.dart';
import 'package:json_annotation/json_annotation.dart';

part 'call_connection.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class CallConnection {
  /// Returns a new [CallConnection] instance.
  CallConnection({
    required this.callId,

    required this.conversationId,

    required this.route,

    required this.video,

    required this.recorded,

    this.mediaServer,
  });

  @JsonKey(name: r'callId', required: true, includeIfNull: false)
  final String callId;

  @JsonKey(name: r'conversationId', required: true, includeIfNull: false)
  final String conversationId;

  @JsonKey(
    name: r'route',
    required: true,
    includeIfNull: false,
    unknownEnumValue: CallRoute.unknownDefaultOpenApi,
  )
  final CallRoute route;

  @JsonKey(name: r'video', required: true, includeIfNull: false)
  final bool video;

  @JsonKey(name: r'recorded', required: true, includeIfNull: false)
  final bool recorded;

  @JsonKey(name: r'mediaServer', required: false, includeIfNull: false)
  final MediaServerAccess? mediaServer;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is CallConnection &&
          other.callId == callId &&
          other.conversationId == conversationId &&
          other.route == route &&
          other.video == video &&
          other.recorded == recorded &&
          other.mediaServer == mediaServer;

  @override
  int get hashCode =>
      callId.hashCode +
      conversationId.hashCode +
      route.hashCode +
      video.hashCode +
      recorded.hashCode +
      mediaServer.hashCode;

  factory CallConnection.fromJson(Map<String, dynamic> json) =>
      _$CallConnectionFromJson(json);

  Map<String, dynamic> toJson() => _$CallConnectionToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
