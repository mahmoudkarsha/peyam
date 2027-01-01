import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/session/session_repository.dart';

/// Replaces a temporary password.
class TemporaryPasswordViewModel extends Notifier<void> {
  @override
  void build() {}

  /// Throws an `ApiError`, which the form shows.
  Future<void> replace(String current, String next) => ref
      .read(sessionRepositoryProvider)
      .replaceTemporaryPassword(current, next);

  /// Leaves instead.
  Future<void> signOut() => ref.read(sessionRepositoryProvider).signOut();
}

/// The view model of the temporary password.
final temporaryPasswordViewModelProvider =
    NotifierProvider.autoDispose<TemporaryPasswordViewModel, void>(
      TemporaryPasswordViewModel.new,
    );
