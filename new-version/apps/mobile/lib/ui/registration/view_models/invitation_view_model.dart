import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/registration/registration_repository.dart';
import 'package:mobile/data/repositories/session/session_repository.dart';
import 'package:mobile/domain/models/registration.dart';
import 'package:mobile/domain/models/session.dart';

/// The address of the signed-in account, or null.
final signedInEmailProvider = Provider.autoDispose<String?>(
  (ref) => switch (ref.watch(sessionProvider)) {
    SignedIn(:final me) => me.email,
    _ => null,
  },
);

/// Joins an organization with the link of an invitation.
class InvitationViewModel extends AsyncNotifier<Invitation> {
  /// [token] is from the link.
  InvitationViewModel(this.token);

  /// The secret of the link.
  final String token;

  @override
  Future<Invitation> build() {
    final registration = ref.watch(registrationRepositoryProvider);
    // Whoever is signed in has arrived. Keeping the token would lead them back
    // here forever, also when the invitation turns out to be broken.
    if (ref.read(sessionProvider) is SignedIn) {
      registration.pendingInvitation = null;
    }
    return registration.invitation(token);
  }

  /// Creates the invited account. Throws an `ApiError`.
  Future<void> register(String name, String password) async {
    final session = ref.read(sessionRepositoryProvider);
    final email = state.requireValue.email;
    await ref
        .read(registrationRepositoryProvider)
        .register(token, name, password);
    ref.read(registrationRepositoryProvider).pendingInvitation = null;
    await session.signIn(email, password);
  }

  /// Joins with the signed-in account. Throws an `ApiError`.
  Future<void> accept() async {
    final session = ref.read(sessionRepositoryProvider);
    final registration = ref.read(registrationRepositoryProvider);
    await registration.accept(token);
    registration.pendingInvitation = null;
    await session.restore();
  }

  /// Comes back to this invitation after the sign-in.
  void signInFirst() =>
      ref.read(registrationRepositoryProvider).pendingInvitation = token;

  /// Forgets the invitation.
  void dismiss() =>
      ref.read(registrationRepositoryProvider).pendingInvitation = null;

  /// Signs out, to accept with another account.
  Future<void> signOut() async {
    final session = ref.read(sessionRepositoryProvider);
    dismiss();
    await session.signOut();
  }
}

/// The view model of one invitation.
final invitationViewModelProvider = AsyncNotifierProvider.autoDispose
    .family<InvitationViewModel, Invitation, String>(InvitationViewModel.new);
