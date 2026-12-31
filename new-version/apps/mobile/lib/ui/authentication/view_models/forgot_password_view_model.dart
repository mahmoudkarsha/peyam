import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/registration/registration_repository.dart';

/// Asks for the email with the link to a new password.
class ForgotPasswordViewModel extends Notifier<bool> {
  /// The state: whether the email is on its way.
  @override
  bool build() => false;

  /// Throws an `ApiError`, which the form shows.
  Future<void> send(String email) async {
    await ref.read(registrationRepositoryProvider).requestPasswordReset(email);
    state = true;
  }
}

/// The view model of the forgotten password.
final forgotPasswordViewModelProvider =
    NotifierProvider.autoDispose<ForgotPasswordViewModel, bool>(
      ForgotPasswordViewModel.new,
    );
