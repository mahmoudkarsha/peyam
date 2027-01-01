//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'me_changes.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class MeChanges {
  /// Returns a new [MeChanges] instance.
  MeChanges({this.name, this.locale});

  @JsonKey(name: r'name', required: false, includeIfNull: false)
  final String? name;

  /// A language of the apps and the emails, as ISO 639 writes it: Kurdish, Arabic, Turkish and English.
  @JsonKey(name: r'locale', required: false, includeIfNull: false)
  final Object? locale;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is MeChanges && other.name == name && other.locale == locale;

  @override
  int get hashCode => name.hashCode + (locale == null ? 0 : locale.hashCode);

  factory MeChanges.fromJson(Map<String, dynamic> json) =>
      _$MeChangesFromJson(json);

  Map<String, dynamic> toJson() => _$MeChangesToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
