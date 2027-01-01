//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:sdk_api/src/generated/src/model/me_organizations_inner.dart';
import 'package:sdk_api/src/generated/src/model/me_user.dart';
import 'package:json_annotation/json_annotation.dart';

part 'me.g.dart';

@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class Me {
  /// Returns a new [Me] instance.
  Me({
    required this.user,

    required this.organizations,

    this.activeOrganizationId,

    this.createsGroups,

    required this.superAdmin,

    required this.twoFactorEnabled,
  });

  @JsonKey(name: r'user', required: true, includeIfNull: false)
  final MeUser user;

  /// Every organization the user is a member of, by name.
  @JsonKey(name: r'organizations', required: true, includeIfNull: false)
  final List<MeOrganizationsInner> organizations;

  /// The organization every other request works in. Missing while none is chosen.
  @JsonKey(name: r'activeOrganizationId', required: false, includeIfNull: false)
  final String? activeOrganizationId;

  /// Whether the user may make groups and channels in the active organization. Missing while none is chosen.
  @JsonKey(name: r'createsGroups', required: false, includeIfNull: false)
  final bool? createsGroups;

  /// Whether the user may use the operations console.
  @JsonKey(name: r'superAdmin', required: true, includeIfNull: false)
  final bool superAdmin;

  /// Whether logging in asks for a second factor.
  @JsonKey(name: r'twoFactorEnabled', required: true, includeIfNull: false)
  final bool twoFactorEnabled;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is Me &&
          other.user == user &&
          other.organizations == organizations &&
          other.activeOrganizationId == activeOrganizationId &&
          other.createsGroups == createsGroups &&
          other.superAdmin == superAdmin &&
          other.twoFactorEnabled == twoFactorEnabled;

  @override
  int get hashCode =>
      user.hashCode +
      organizations.hashCode +
      activeOrganizationId.hashCode +
      createsGroups.hashCode +
      superAdmin.hashCode +
      twoFactorEnabled.hashCode;

  factory Me.fromJson(Map<String, dynamic> json) => _$MeFromJson(json);

  Map<String, dynamic> toJson() => _$MeToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
