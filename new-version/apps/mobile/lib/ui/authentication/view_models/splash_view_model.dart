import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/session/session_repository.dart';
import 'package:mobile/domain/models/session.dart';

/// Looks at the stored login, and offers to try again.
class SplashViewModel extends Notifier<Session> {
  @override
  Session build() => ref.watch(sessionProvider);

  /// Tries again.
  Future<void> retry() => ref.read(sessionRepositoryProvider).restore();

  /// Forgets the login.
  Future<void> signOut() => ref.read(sessionRepositoryProvider).signOut();
}

/// The view model of the start.
final splashViewModelProvider = NotifierProvider<SplashViewModel, Session>(
  SplashViewModel.new,
);
