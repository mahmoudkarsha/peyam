//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'confirmation.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class Confirmation {
  /// Returns a new [Confirmation] instance.
  Confirmation({required this.password, required this.code});

  @JsonKey(name: r'password', required: true, includeIfNull: false)
  final String password;

  /// The code that the authenticator app shows now. A backup code isn't accepted.
  @JsonKey(name: r'code', required: true, includeIfNull: false)
  final String code;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is Confirmation && other.password == password && other.code == code;

  @override
  int get hashCode => password.hashCode + code.hashCode;

  factory Confirmation.fromJson(Map<String, dynamic> json) =>
      _$ConfirmationFromJson(json);

  Map<String, dynamic> toJson() => _$ConfirmationToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
