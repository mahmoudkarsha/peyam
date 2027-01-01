import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/session/session_repository_remote.dart';
import 'package:mobile/data/services/account_api.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:mobile/data/services/chat_store.dart';
import 'package:mobile/data/services/push_registration.dart';
import 'package:mobile/data/services/session_store.dart';
import 'package:mobile/domain/models/session.dart';

/// Who is signed in: the source of truth for the whole app.
abstract interface class SessionRepository {
  /// The state now.
  Session get current;

  /// Every new state.
  Stream<Session> get changes;

  /// Why the server ended the login last, as it said it; null when it didn't.
  String? get endReason;

  /// The server says why it ended the login.
  void endedBecause(String reason);

  /// Looks at the stored login, or loads the person again.
  Future<void> restore();

  /// Signs in; the state says what comes next. Throws an `ApiError`.
  Future<void> signIn(String email, String password);

  /// Sends the second step. Throws an `ApiError`.
  Future<void> verifySecondStep(String code, {required bool isRecovery});

  /// Replaces a temporary password. Throws an `ApiError`.
  Future<void> replaceTemporaryPassword(String current, String next);

  /// Works in this organization from now on. Throws an `ApiError`.
  Future<void> chooseOrganization(String id);

  /// Looks at the person again after the second step was set up.
  Future<void> finishSecondStepSetup();

  /// Ends the login, also when the API can't be reached.
  Future<void> signOut();
}

/// The session repository.
final sessionRepositoryProvider = Provider<SessionRepository>((ref) {
  final repository = SessionRepositoryRemote(
    api: ref.watch(accountApiProvider),
    profile: ref.watch(apiClientProvider).sdk.getProfileApi(),
    phone: ref.watch(chatStoreProvider),
    store: ref.watch(sessionStoreProvider),
    events: ref.watch(apiClientProvider).sessionEvents,
    // Read only then: nothing of notifications is made before.
    beforeSignOut: () => ref.read(pushRegistrationProvider).unregister(),
  );
  ref.onDispose(repository.dispose);
  return repository;
});

/// The session, for whoever shows something that depends on it.
final sessionProvider = NotifierProvider<SessionNotifier, Session>(
  SessionNotifier.new,
);

/// Follows the repository.
class SessionNotifier extends Notifier<Session> {
  @override
  Session build() {
    final repository = ref.watch(sessionRepositoryProvider);
    final subscription = repository.changes.listen((next) => state = next);
    ref.onDispose(subscription.cancel);
    return repository.current;
  }
}
