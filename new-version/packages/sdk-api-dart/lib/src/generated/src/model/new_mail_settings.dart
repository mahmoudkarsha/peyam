//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/confirmation.dart';
import 'package:json_annotation/json_annotation.dart';

part 'new_mail_settings.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class NewMailSettings {
  /// Returns a new [NewMailSettings] instance.
  NewMailSettings({
    required this.host,

    required this.port,

    this.username,

    this.password,

    required this.sender,

    required this.confirmation,
  });

  /// A public name or address, without a protocol.
  @JsonKey(name: r'host', required: true, includeIfNull: false)
  final String host;

  // minimum: 1
  // maximum: 65535
  @JsonKey(name: r'port', required: true, includeIfNull: false)
  final int port;

  /// Left out for a server without a login.
  @JsonKey(name: r'username', required: false, includeIfNull: false)
  final String? username;

  /// Stored encrypted. Left out keeps the stored one, as long as host, port and username stay.
  @JsonKey(name: r'password', required: false, includeIfNull: false)
  final String? password;

  /// Who the emails come from: `hello@example.com` or `Example Chat <hello@example.com>`.
  @JsonKey(name: r'sender', required: true, includeIfNull: false)
  final String sender;

  @JsonKey(name: r'confirmation', required: true, includeIfNull: false)
  final Confirmation confirmation;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is NewMailSettings &&
          other.host == host &&
          other.port == port &&
          other.username == username &&
          other.password == password &&
          other.sender == sender &&
          other.confirmation == confirmation;

  @override
  int get hashCode =>
      host.hashCode +
      port.hashCode +
      username.hashCode +
      password.hashCode +
      sender.hashCode +
      confirmation.hashCode;

  factory NewMailSettings.fromJson(Map<String, dynamic> json) =>
      _$NewMailSettingsFromJson(json);

  Map<String, dynamic> toJson() => _$NewMailSettingsToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
