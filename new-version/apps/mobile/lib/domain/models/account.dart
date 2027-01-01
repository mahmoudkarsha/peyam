/// What others in the organization see of the person, and they can change.
class Profile {
  /// Made by the account repository.
  const Profile({this.handle, this.bio, this.pictureFileId});

  /// The own picture in this organization, if there is one.
  final String? pictureFileId;

  /// The short name; an admin of the organization changes it.
  final String? handle;

  /// What the person says about themselves.
  final String? bio;
}

/// One login of the person: a phone or a browser.
class Login {
  /// Made by the account repository.
  const Login({
    required this.id,
    required this.isThisDevice,
    required this.lastUsedAt,
    this.device,
  });

  /// Its ID.
  final String id;

  /// Whether it is the login of this app.
  final bool isThisDevice;

  /// When it was last used.
  final DateTime lastUsedAt;

  /// What the browser or app called itself.
  final String? device;
}
