import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/session/session_repository.dart';
import 'package:mobile/domain/models/session.dart';

/// Signs in with email and password.
class SignInViewModel extends Notifier<bool> {
  /// The state says whether the login was ended from outside.
  @override
  bool build() => switch (ref.watch(sessionProvider)) {
    SignedOut(:final ended) => ended,
    _ => false,
  };

  /// Throws an `ApiError`, which the form shows.
  Future<void> signIn(String email, String password) =>
      ref.read(sessionRepositoryProvider).signIn(email, password);
}

/// The view model of the sign-in screen.
final signInViewModelProvider = NotifierProvider<SignInViewModel, bool>(
  SignInViewModel.new,
);

/// Why the server ended the login, when it said it.
final signOutReasonProvider = Provider<String?>((ref) {
  ref.watch(sessionProvider);
  return ref.watch(sessionRepositoryProvider).endReason;
});
