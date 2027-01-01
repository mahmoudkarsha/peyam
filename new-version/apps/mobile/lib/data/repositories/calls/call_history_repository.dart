import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/calls/call_history_repository_remote.dart';
import 'package:mobile/data/repositories/calls/call_repository.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:mobile/data/services/chat_store.dart';
import 'package:mobile/data/services/live_connection.dart';
import 'package:mobile/domain/models/call.dart';

/// The calls that are over, as the API keeps them.
abstract interface class CallHistoryRepository {
  /// One page, the newest first; `cursor` is the one of the page before.
  /// Throws an `ApiError`.
  Future<PastCallPage> page({required bool missedOnly, String? cursor});

  /// The first page as it was last, for a start without a connection.
  Future<List<PastCall>> kept();

  /// Says that the list changed and is to be loaded again.
  Stream<void> get changes;

  /// Stops listening.
  Future<void> dispose();
}

/// The history of the current person and organization; null while there is
/// none.
final callHistoryRepositoryProvider = Provider<CallHistoryRepository?>((ref) {
  final scope = ref.watch(callScopeProvider);
  if (scope == null) return null;
  final repository = CallHistoryRepositoryRemote(
    documentName: 'calls-${scope.replaceAll('/', '-')}',
    calls: ref.watch(apiClientProvider).sdk.getCallsApi(),
    live: ref.watch(liveConnectionProvider),
    store: ref.watch(chatStoreProvider),
  );
  ref.onDispose(repository.dispose);
  return repository;
});
