import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/registration/registration_repository_remote.dart';
import 'package:mobile/data/services/account_api.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:mobile/domain/models/registration.dart';
import 'package:mobile/shared/config/env.dart';

/// Getting an account or a password. Every method throws an `ApiError`.
abstract interface class RegistrationRepository {
  /// The invitation that waits for the person to sign in.
  String? get pendingInvitation;

  set pendingInvitation(String? token);

  /// What the sign-up page may offer.
  Future<SignUpOffer> offer(String? inviteToken);

  /// Creates an account; the address must be confirmed by email.
  Future<void> signUp({
    required String name,
    required String email,
    required String password,
    required String locale,
    String? inviteToken,
  });

  /// The invitation behind a link.
  Future<Invitation> invitation(String token);

  /// Creates the invited account; the person signs in with it afterwards.
  Future<void> register(String token, String name, String password);

  /// Joins with the signed-in account.
  Future<void> accept(String token);

  /// Asks for the email with the link to a new password.
  Future<void> requestPasswordReset(String email);

  /// Sets the password with the token of that link.
  Future<void> resetPassword(String token, String password);
}

/// The registration repository.
final registrationRepositoryProvider = Provider<RegistrationRepository>(
  (ref) => RegistrationRepositoryRemote(
    api: ref.watch(accountApiProvider),
    registration: ref.watch(apiClientProvider).sdk.getRegistrationApi(),
    invitations: ref
        .watch(apiClientProvider)
        .sdk
        .getOrganizationInvitationsApi(),
    webUrl: ref.watch(envProvider).webUrl,
  ),
);
