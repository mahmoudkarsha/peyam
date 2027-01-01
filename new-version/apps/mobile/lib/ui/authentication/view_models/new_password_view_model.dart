import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/registration/registration_repository.dart';

/// Sets a new password with the token of an emailed link.
class NewPasswordViewModel extends Notifier<bool> {
  /// The state: whether the password is set.
  @override
  bool build() => false;

  /// Throws an `ApiError`, which the form shows.
  Future<void> save(String token, String password) async {
    await ref
        .read(registrationRepositoryProvider)
        .resetPassword(token, password);
    state = true;
  }
}

/// The view model of the new password.
final newPasswordViewModelProvider =
    NotifierProvider.autoDispose<NewPasswordViewModel, bool>(
      NewPasswordViewModel.new,
    );
