/// The person's role in an organization.
enum OrganizationRole {
  /// Decides everything.
  owner,

  /// Manages people.
  admin,

  /// Everybody else.
  member,
}

/// One organization that the person is a member of.
class Organization {
  /// Made by the session repository.
  const Organization({
    required this.id,
    required this.name,
    required this.role,
  });

  /// Its ID.
  final String id;

  /// Its name.
  final String name;

  /// The person's role in it.
  final OrganizationRole role;
}

/// The signed-in person and their organizations.
class Me {
  /// Made by the session repository.
  const Me({
    required this.id,
    required this.email,
    required this.name,
    required this.organizations,
    this.activeOrganizationId,
    this.createsGroups = false,
    this.hasSecondStep = false,
  });

  /// The person's ID.
  final String id;

  /// The address they sign in with.
  final String email;

  /// Their name.
  final String name;

  /// Where they are a member.
  final List<Organization> organizations;

  /// The organization that everything happens in; null while none is chosen.
  final String? activeOrganizationId;

  /// Whether they may make groups and channels in the chosen organization.
  final bool createsGroups;

  /// Whether their second step is on.
  final bool hasSecondStep;

  /// The chosen organization.
  Organization? get activeOrganization => organizations
      .where((organization) => organization.id == activeOrganizationId)
      .firstOrNull;

  /// Only people in two or more ever see that there is a choice.
  bool get canSwitch => organizations.length > 1;
}
