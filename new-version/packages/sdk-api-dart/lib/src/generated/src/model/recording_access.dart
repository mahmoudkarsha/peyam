//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/person.dart';
import 'package:sdk_api/src/generated/src/model/recording_access_action.dart';
import 'package:json_annotation/json_annotation.dart';

part 'recording_access.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class RecordingAccess {
  /// Returns a new [RecordingAccess] instance.
  RecordingAccess({
    required this.id,

    required this.recordingId,

    required this.person,

    required this.action,

    required this.createdAt,
  });

  @JsonKey(name: r'id', required: true, includeIfNull: false)
  final String id;

  @JsonKey(name: r'recordingId', required: true, includeIfNull: false)
  final String recordingId;

  @JsonKey(name: r'person', required: true, includeIfNull: false)
  final Person person;

  @JsonKey(
    name: r'action',
    required: true,
    includeIfNull: false,
    unknownEnumValue: RecordingAccessAction.unknownDefaultOpenApi,
  )
  final RecordingAccessAction action;

  @JsonKey(name: r'createdAt', required: true, includeIfNull: false)
  final DateTime createdAt;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is RecordingAccess &&
          other.id == id &&
          other.recordingId == recordingId &&
          other.person == person &&
          other.action == action &&
          other.createdAt == createdAt;

  @override
  int get hashCode =>
      id.hashCode +
      recordingId.hashCode +
      person.hashCode +
      action.hashCode +
      createdAt.hashCode;

  factory RecordingAccess.fromJson(Map<String, dynamic> json) =>
      _$RecordingAccessFromJson(json);

  Map<String, dynamic> toJson() => _$RecordingAccessToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
