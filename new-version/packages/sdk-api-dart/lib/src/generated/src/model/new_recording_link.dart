//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/recording_use.dart';
import 'package:json_annotation/json_annotation.dart';

part 'new_recording_link.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class NewRecordingLink {
  /// Returns a new [NewRecordingLink] instance.
  NewRecordingLink({required this.use});

  @JsonKey(
    name: r'use',
    required: true,
    includeIfNull: false,
    unknownEnumValue: RecordingUse.unknownDefaultOpenApi,
  )
  final RecordingUse use;

  @override
  bool operator ==(Object other) =>
      identical(this, other) || other is NewRecordingLink && other.use == use;

  @override
  int get hashCode => use.hashCode;

  factory NewRecordingLink.fromJson(Map<String, dynamic> json) =>
      _$NewRecordingLinkFromJson(json);

  Map<String, dynamic> toJson() => _$NewRecordingLinkToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
