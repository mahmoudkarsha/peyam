//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'live_ticket.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class LiveTicket {
  /// Returns a new [LiveTicket] instance.
  LiveTicket({
    required this.url,

    required this.ticket,

    required this.expiresAt,
  });

  /// The address for Socket.IO, without the ticket.
  @JsonKey(name: r'url', required: true, includeIfNull: false)
  final String url;

  /// Goes into `auth.ticket`, never into an address. Works once.
  @JsonKey(name: r'ticket', required: true, includeIfNull: false)
  final String ticket;

  /// One minute after it was made.
  @JsonKey(name: r'expiresAt', required: true, includeIfNull: false)
  final DateTime expiresAt;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is LiveTicket &&
          other.url == url &&
          other.ticket == ticket &&
          other.expiresAt == expiresAt;

  @override
  int get hashCode => url.hashCode + ticket.hashCode + expiresAt.hashCode;

  factory LiveTicket.fromJson(Map<String, dynamic> json) =>
      _$LiveTicketFromJson(json);

  Map<String, dynamic> toJson() => _$LiveTicketToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
