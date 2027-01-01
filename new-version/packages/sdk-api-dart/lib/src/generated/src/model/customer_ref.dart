//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'customer_ref.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class CustomerRef {
  /// Returns a new [CustomerRef] instance.
  CustomerRef({required this.id, required this.name});

  @JsonKey(name: r'id', required: true, includeIfNull: false)
  final String id;

  @JsonKey(name: r'name', required: true, includeIfNull: false)
  final String name;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is CustomerRef && other.id == id && other.name == name;

  @override
  int get hashCode => id.hashCode + name.hashCode;

  factory CustomerRef.fromJson(Map<String, dynamic> json) =>
      _$CustomerRefFromJson(json);

  Map<String, dynamic> toJson() => _$CustomerRefToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
