//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

part 'customer_owner.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class CustomerOwner {
  /// Returns a new [CustomerOwner] instance.
  CustomerOwner({
    required this.userId,

    required this.name,

    required this.email,

    required this.status,
  });

  @JsonKey(name: r'userId', required: true, includeIfNull: false)
  final String userId;

  @JsonKey(name: r'name', required: true, includeIfNull: false)
  final String name;

  @JsonKey(name: r'email', required: true, includeIfNull: false)
  final String email;

  /// `INVITED` until the first login.
  @JsonKey(
    name: r'status',
    required: true,
    includeIfNull: false,
    unknownEnumValue: CustomerOwnerStatusEnum.unknownDefaultOpenApi,
  )
  final CustomerOwnerStatusEnum status;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is CustomerOwner &&
          other.userId == userId &&
          other.name == name &&
          other.email == email &&
          other.status == status;

  @override
  int get hashCode =>
      userId.hashCode + name.hashCode + email.hashCode + status.hashCode;

  factory CustomerOwner.fromJson(Map<String, dynamic> json) =>
      _$CustomerOwnerFromJson(json);

  Map<String, dynamic> toJson() => _$CustomerOwnerToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}

/// `INVITED` until the first login.
enum CustomerOwnerStatusEnum {
  @JsonValue(r'INVITED')
  INVITED(r'INVITED'),
  @JsonValue(r'PASSWORD_CHANGE_REQUIRED')
  PASSWORD_CHANGE_REQUIRED(r'PASSWORD_CHANGE_REQUIRED'),
  @JsonValue(r'ACTIVE')
  ACTIVE(r'ACTIVE'),
  @JsonValue(r'unknown_default_open_api')
  unknownDefaultOpenApi(r'unknown_default_open_api');

  const CustomerOwnerStatusEnum(this.value);

  final String value;

  @override
  String toString() => value;
}
