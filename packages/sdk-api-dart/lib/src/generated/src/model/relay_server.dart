//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'relay_server.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class RelayServer {
  /// Returns a new [RelayServer] instance.
  RelayServer({required this.urls, this.username, this.credential});

  @JsonKey(name: r'urls', required: true, includeIfNull: false)
  final List<String> urls;

  @JsonKey(name: r'username', required: false, includeIfNull: false)
  final String? username;

  @JsonKey(name: r'credential', required: false, includeIfNull: false)
  final String? credential;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is RelayServer &&
          other.urls == urls &&
          other.username == username &&
          other.credential == credential;

  @override
  int get hashCode => urls.hashCode + username.hashCode + credential.hashCode;

  factory RelayServer.fromJson(Map<String, dynamic> json) =>
      _$RelayServerFromJson(json);

  Map<String, dynamic> toJson() => _$RelayServerToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
