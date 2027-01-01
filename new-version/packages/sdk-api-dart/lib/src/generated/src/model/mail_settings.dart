//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/mail_server.dart';
import 'package:sdk_api/src/generated/src/model/mail_source.dart';
import 'package:json_annotation/json_annotation.dart';

part 'mail_settings.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class MailSettings {
  /// Returns a new [MailSettings] instance.
  MailSettings({required this.source_, this.current, this.updatedAt});

  @JsonKey(
    name: r'source',
    required: true,
    includeIfNull: false,
    unknownEnumValue: MailSource.unknownDefaultOpenApi,
  )
  final MailSource source_;

  /// Missing when there is no mail server.
  @JsonKey(name: r'current', required: false, includeIfNull: false)
  final MailServer? current;

  /// Missing while nothing is stored in this console.
  @JsonKey(name: r'updatedAt', required: false, includeIfNull: false)
  final DateTime? updatedAt;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is MailSettings &&
          other.source_ == source_ &&
          other.current == current &&
          other.updatedAt == updatedAt;

  @override
  int get hashCode => source_.hashCode + current.hashCode + updatedAt.hashCode;

  factory MailSettings.fromJson(Map<String, dynamic> json) =>
      _$MailSettingsFromJson(json);

  Map<String, dynamic> toJson() => _$MailSettingsToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
