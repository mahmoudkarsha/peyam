//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'ban.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class Ban {
  /// Returns a new [Ban] instance.
  Ban({this.reason, this.expiresInSeconds});

  @JsonKey(name: r'reason', required: false, includeIfNull: false)
  final String? reason;

  /// For good when missing.
  // minimum: 1
  // maximum: 315360000
  @JsonKey(name: r'expiresInSeconds', required: false, includeIfNull: false)
  final int? expiresInSeconds;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is Ban &&
          other.reason == reason &&
          other.expiresInSeconds == expiresInSeconds;

  @override
  int get hashCode => reason.hashCode + expiresInSeconds.hashCode;

  factory Ban.fromJson(Map<String, dynamic> json) => _$BanFromJson(json);

  Map<String, dynamic> toJson() => _$BanToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
