//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'mail_server.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class MailServer {
  /// Returns a new [MailServer] instance.
  MailServer({
    required this.host,

    required this.port,

    this.username,

    required this.sender,

    required this.passwordSet,
  });

  @JsonKey(name: r'host', required: true, includeIfNull: false)
  final String host;

  @JsonKey(name: r'port', required: true, includeIfNull: false)
  final int port;

  /// Missing for a server without a login.
  @JsonKey(name: r'username', required: false, includeIfNull: false)
  final String? username;

  @JsonKey(name: r'sender', required: true, includeIfNull: false)
  final String sender;

  @JsonKey(name: r'passwordSet', required: true, includeIfNull: false)
  final bool passwordSet;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is MailServer &&
          other.host == host &&
          other.port == port &&
          other.username == username &&
          other.sender == sender &&
          other.passwordSet == passwordSet;

  @override
  int get hashCode =>
      host.hashCode +
      port.hashCode +
      username.hashCode +
      sender.hashCode +
      passwordSet.hashCode;

  factory MailServer.fromJson(Map<String, dynamic> json) =>
      _$MailServerFromJson(json);

  Map<String, dynamic> toJson() => _$MailServerToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
