import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/session/session_repository.dart';

/// The second step of the sign-in.
class SecondStepViewModel extends Notifier<bool> {
  /// The state: whether a recovery code is typed instead of the app's code.
  @override
  bool build() => false;

  /// Changes between the two kinds of code.
  void toggleRecovery() => state = !state;

  /// Throws an `ApiError`, which the form shows.
  Future<void> verify(String code) => ref
      .read(sessionRepositoryProvider)
      .verifySecondStep(code, isRecovery: state);

  /// Goes back to email and password.
  Future<void> cancel() => ref.read(sessionRepositoryProvider).signOut();
}

/// The view model of the second step.
final secondStepViewModelProvider =
    NotifierProvider.autoDispose<SecondStepViewModel, bool>(
      SecondStepViewModel.new,
    );
