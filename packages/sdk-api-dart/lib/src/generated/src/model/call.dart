//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/my_call_state.dart';
import 'package:sdk_api/src/generated/src/model/call_route.dart';
import 'package:sdk_api/src/generated/src/model/person.dart';
import 'package:sdk_api/src/generated/src/model/call_status.dart';
import 'package:json_annotation/json_annotation.dart';

part 'call.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class Call {
  /// Returns a new [Call] instance.
  Call({
    required this.id,

    required this.conversationId,

    this.conversationName,

    required this.route,

    required this.status,

    required this.myState,

    required this.video,

    required this.recorded,

    required this.startedBy,

    required this.participants,

    this.screenSharedByUserId,

    this.offer,

    required this.startedAt,
  });

  @JsonKey(name: r'id', required: true, includeIfNull: false)
  final String id;

  @JsonKey(name: r'conversationId', required: true, includeIfNull: false)
  final String conversationId;

  /// Missing with a direct conversation: take the name of `startedBy`.
  @JsonKey(name: r'conversationName', required: false, includeIfNull: false)
  final String? conversationName;

  @JsonKey(
    name: r'route',
    required: true,
    includeIfNull: false,
    unknownEnumValue: CallRoute.unknownDefaultOpenApi,
  )
  final CallRoute route;

  @JsonKey(
    name: r'status',
    required: true,
    includeIfNull: false,
    unknownEnumValue: CallStatus.unknownDefaultOpenApi,
  )
  final CallStatus status;

  @JsonKey(
    name: r'myState',
    required: true,
    includeIfNull: false,
    unknownEnumValue: MyCallState.unknownDefaultOpenApi,
  )
  final MyCallState myState;

  @JsonKey(name: r'video', required: true, includeIfNull: false)
  final bool video;

  /// Show it before the person answers or joins, and during the call.
  @JsonKey(name: r'recorded', required: true, includeIfNull: false)
  final bool recorded;

  @JsonKey(name: r'startedBy', required: true, includeIfNull: false)
  final Person startedBy;

  /// Who is in it now.
  @JsonKey(name: r'participants', required: true, includeIfNull: false)
  final List<Person> participants;

  @JsonKey(name: r'screenSharedByUserId', required: false, includeIfNull: false)
  final String? screenSharedByUserId;

  /// The SDP of the caller. Only with `DIRECT`, and only while it rings for you.
  @JsonKey(name: r'offer', required: false, includeIfNull: false)
  final String? offer;

  @JsonKey(name: r'startedAt', required: true, includeIfNull: false)
  final DateTime startedAt;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is Call &&
          other.id == id &&
          other.conversationId == conversationId &&
          other.conversationName == conversationName &&
          other.route == route &&
          other.status == status &&
          other.myState == myState &&
          other.video == video &&
          other.recorded == recorded &&
          other.startedBy == startedBy &&
          other.participants == participants &&
          other.screenSharedByUserId == screenSharedByUserId &&
          other.offer == offer &&
          other.startedAt == startedAt;

  @override
  int get hashCode =>
      id.hashCode +
      conversationId.hashCode +
      conversationName.hashCode +
      route.hashCode +
      status.hashCode +
      myState.hashCode +
      video.hashCode +
      recorded.hashCode +
      startedBy.hashCode +
      participants.hashCode +
      screenSharedByUserId.hashCode +
      offer.hashCode +
      startedAt.hashCode;

  factory Call.fromJson(Map<String, dynamic> json) => _$CallFromJson(json);

  Map<String, dynamic> toJson() => _$CallToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
