//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/relay_server.dart';
import 'package:json_annotation/json_annotation.dart';

part 'relay_credentials.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class RelayCredentials {
  /// Returns a new [RelayCredentials] instance.
  RelayCredentials({required this.iceServers, required this.expiresAt});

  /// Empty when the server has no relay.
  @JsonKey(name: r'iceServers', required: true, includeIfNull: false)
  final List<RelayServer> iceServers;

  @JsonKey(name: r'expiresAt', required: true, includeIfNull: false)
  final DateTime expiresAt;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is RelayCredentials &&
          other.iceServers == iceServers &&
          other.expiresAt == expiresAt;

  @override
  int get hashCode => iceServers.hashCode + expiresAt.hashCode;

  factory RelayCredentials.fromJson(Map<String, dynamic> json) =>
      _$RelayCredentialsFromJson(json);

  Map<String, dynamic> toJson() => _$RelayCredentialsToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
