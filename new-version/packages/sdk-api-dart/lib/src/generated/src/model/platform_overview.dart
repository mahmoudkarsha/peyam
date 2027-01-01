//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/queue_stats.dart';
import 'package:json_annotation/json_annotation.dart';

part 'platform_overview.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class PlatformOverview {
  /// Returns a new [PlatformOverview] instance.
  PlatformOverview({
    required this.organizations,

    required this.users,

    this.onlineUsers,

    required this.messageCountLastDay,

    required this.redis,

    required this.queues,
  });

  @JsonKey(name: r'organizations', required: true, includeIfNull: false)
  final int organizations;

  @JsonKey(name: r'users', required: true, includeIfNull: false)
  final int users;

  /// Who has the app open now, on the whole platform. Somebody who is connected in two organizations counts twice. Missing while Redis doesn't answer.
  @JsonKey(name: r'onlineUsers', required: false, includeIfNull: false)
  final int? onlineUsers;

  /// Messages of the last 24 hours, on the whole platform. There is no number for an organization, a conversation or a person.
  @JsonKey(name: r'messageCountLastDay', required: true, includeIfNull: false)
  final int messageCountLastDay;

  /// `DOWN`: `queues` is empty.
  @JsonKey(
    name: r'redis',
    required: true,
    includeIfNull: false,
    unknownEnumValue: PlatformOverviewRedisEnum.unknownDefaultOpenApi,
  )
  final PlatformOverviewRedisEnum redis;

  @JsonKey(name: r'queues', required: true, includeIfNull: false)
  final List<QueueStats> queues;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is PlatformOverview &&
          other.organizations == organizations &&
          other.users == users &&
          other.onlineUsers == onlineUsers &&
          other.messageCountLastDay == messageCountLastDay &&
          other.redis == redis &&
          other.queues == queues;

  @override
  int get hashCode =>
      organizations.hashCode +
      users.hashCode +
      onlineUsers.hashCode +
      messageCountLastDay.hashCode +
      redis.hashCode +
      queues.hashCode;

  factory PlatformOverview.fromJson(Map<String, dynamic> json) =>
      _$PlatformOverviewFromJson(json);

  Map<String, dynamic> toJson() => _$PlatformOverviewToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}

/// `DOWN`: `queues` is empty.
enum PlatformOverviewRedisEnum {
  @JsonValue(r'UP')
  UP(r'UP'),
  @JsonValue(r'DOWN')
  DOWN(r'DOWN'),
  @JsonValue(r'unknown_default_open_api')
  unknownDefaultOpenApi(r'unknown_default_open_api');

  const PlatformOverviewRedisEnum(this.value);

  final String value;

  @override
  String toString() => value;
}
