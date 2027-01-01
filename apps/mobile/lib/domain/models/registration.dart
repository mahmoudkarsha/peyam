import 'me.dart';

/// What the sign-up page may offer.
class SignUpOffer {
  /// Made by the registration repository.
  const SignUpOffer({required this.isOpen, this.invitedEmail});

  /// Anyone may create an account.
  final bool isOpen;

  /// The address of a valid account invitation.
  final String? invitedEmail;
}

/// An invitation into an organization, from the link in an email.
class Invitation {
  /// Made by the registration repository.
  const Invitation({
    required this.organizationName,
    required this.email,
    required this.role,
    required this.hasAccount,
    this.isOpen = true,
  });

  /// Where the person is invited to.
  final String organizationName;

  /// The invited address.
  final String email;

  /// What they will be there.
  final OrganizationRole role;

  /// Whether that address has an account already.
  final bool hasAccount;

  /// False when it was used, withdrawn or is too old.
  final bool isOpen;
}
