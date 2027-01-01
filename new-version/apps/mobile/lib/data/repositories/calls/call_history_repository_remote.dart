import 'dart:async';

import 'package:mobile/data/repositories/calls/call_history_repository.dart';
import 'package:mobile/data/repositories/calls/call_json.dart';
import 'package:mobile/data/services/chat_store.dart';
import 'package:mobile/data/services/live_connection.dart';
import 'package:mobile/domain/models/call.dart';
import 'package:sdk_api/sdk_api.dart' as api;

/// How many calls come at once.
const pastCallsPage = 20;

/// [CallHistoryRepository] against the API. The first page of all calls stays on
/// the phone, encrypted like the chats, and goes with them at the logout.
class CallHistoryRepositoryRemote implements CallHistoryRepository {
  /// One per person and organization.
  CallHistoryRepositoryRemote({
    required this.documentName,
    required this._calls,
    required LiveConnection live,
    required this._store,
  }) {
    _events = live.events.listen(_onEvent);
  }

  /// The name of the document on the phone.
  final String documentName;

  final api.CallsApi _calls;
  final ChatStore _store;
  final _changes = StreamController<void>.broadcast(sync: true);
  late final StreamSubscription<LiveEvent> _events;

  @override
  Stream<void> get changes => _changes.stream;

  void _onEvent(LiveEvent event) {
    final changed = switch (event.type) {
      'READY' || 'CONVERSATION_REMOVED' => true,
      'MESSAGE_CREATED' ||
      'MESSAGE_CHANGED' => (event.data['message'] as Map?)?['call'] != null,
      _ => false,
    };
    if (changed) _changes.add(null);
  }

  @override
  Future<PastCallPage> page({required bool missedOnly, String? cursor}) async {
    final answer = (await _calls.listPastCalls(
      limit: pastCallsPage,
      cursor: cursor,
      missed: missedOnly ? true : null,
    )).data!;
    final json = [for (final item in answer.items) item.toJson()];
    if (cursor == null && !missedOnly) {
      await _store.write(documentName, {'items': json});
    }
    return (
      items: [for (final item in json) pastCallOf(item)],
      nextCursor: answer.nextCursor,
    );
  }

  @override
  Future<List<PastCall>> kept() async {
    final document = await _store.read(documentName);
    return [
      for (final item in document?['items'] as List? ?? const <Object>[])
        pastCallOf((item as Map).cast()),
    ];
  }

  @override
  Future<void> dispose() async {
    await _events.cancel();
    await _changes.close();
  }
}
