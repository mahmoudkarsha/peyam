import 'dart:async';

import 'package:mobile/data/repositories/chat/chat_repository.dart';
import 'package:mobile/domain/models/chat.dart';

/// Chats in memory, set by hand.
class ChatRepositoryFake implements ChatRepository {
  /// Starts with [current], loaded and empty.
  ChatRepositoryFake([
    this.current = const ChatSnapshot(isLoaded: true, isConnected: true),
  ]);

  @override
  ChatSnapshot current;

  final _changes = StreamController<ChatSnapshot>.broadcast(sync: true);
  final _notices = StreamController<ChatNotice>.broadcast(sync: true);

  /// What was called, in order.
  final calls = <String>[];

  /// Thrown by the next calls, when set.
  Exception? failure;

  /// Moves to another state.
  void emit(ChatSnapshot next) {
    current = next;
    _changes.add(next);
  }

  /// Says something.
  void notify(ChatNotice notice) => _notices.add(notice);

  Future<void> _call(String call) async {
    calls.add(call);
    if (failure case final failure?) throw failure;
  }

  @override
  Stream<ChatSnapshot> get changes => _changes.stream;

  @override
  Stream<ChatNotice> get notices => _notices.stream;

  @override
  Future<void> start() => _call('start');

  @override
  Future<void> resume() => _call('resume');

  @override
  void pause() => calls.add('pause');

  @override
  Future<void> refresh() => _call('refresh');

  @override
  Future<void> loadHistory(String conversationId) =>
      _call('history $conversationId');

  @override
  Future<void> loadOlder(String conversationId) =>
      _call('older $conversationId');

  @override
  void setOpen(String? conversationId) => calls.add('open $conversationId');

  @override
  Future<void> send(
    String conversationId, {
    required MessageType type,
    String? text,
    Attachment? file,
    String? replyToId,
  }) => _call(
    'send $conversationId ${type.name} ${text ?? file?.name} $replyToId',
  );

  @override
  Future<void> retry(String clientMessageId) => _call('retry $clientMessageId');

  @override
  Future<void> discard(String clientMessageId) =>
      _call('discard $clientMessageId');

  @override
  Future<void> edit(String messageId, String text) =>
      _call('edit $messageId $text');

  @override
  Future<void> delete(String messageId) => _call('delete $messageId');

  @override
  void typing(String conversationId, {required bool isTyping}) =>
      calls.add('typing $conversationId $isTyping');

  @override
  Future<bool> poke(String conversationId) async {
    await _call('poke $conversationId');
    return true;
  }

  @override
  void upsert(Conversation conversation) =>
      calls.add('upsert ${conversation.id}');

  @override
  void remove(String conversationId) => calls.add('remove $conversationId');

  @override
  Future<void> dispose() async {}

  @override
  Future<void> watchPresence(Iterable<String> userIds) =>
      _call('watch ${userIds.join(',')}');
}
