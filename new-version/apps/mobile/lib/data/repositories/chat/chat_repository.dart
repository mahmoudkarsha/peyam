import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/chat/chat_repository_remote.dart';
import 'package:mobile/data/repositories/chat/chat_scope.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:mobile/data/services/chat_store.dart';
import 'package:mobile/data/services/file_transfer.dart';
import 'package:mobile/data/services/live_connection.dart';
import 'package:mobile/domain/models/chat.dart';

/// The conversations and their messages: the source of truth for the chat
/// screens. What was read stays on the phone, and what is sent without a
/// connection goes out later, once and in its order.
abstract interface class ChatRepository {
  /// The state now.
  ChatSnapshot get current;

  /// Every new state.
  Stream<ChatSnapshot> get changes;

  /// Pokes and refused files.
  Stream<ChatNotice> get notices;

  /// Reads what is on the phone, connects and loads.
  Future<void> start();

  /// The app came back to the front.
  Future<void> resume();

  /// The app went to the back.
  void pause();

  /// Loads the list of conversations again.
  Future<void> refresh();

  /// Loads the newest messages of a conversation.
  Future<void> loadHistory(String conversationId);

  /// Loads the ones before.
  Future<void> loadOlder(String conversationId);

  /// The conversation on the screen; its messages count as read.
  void setOpen(String? conversationId);

  /// Puts a message in the queue.
  Future<void> send(
    String conversationId, {
    required MessageType type,
    String? text,
    Attachment? file,
    String? replyToId,
  });

  /// Sends a refused message again.
  Future<void> retry(String clientMessageId);

  /// Forgets a waiting message.
  Future<void> discard(String clientMessageId);

  /// Changes the text of an own message. Throws an `ApiError`.
  Future<void> edit(String messageId, String text);

  /// Deletes a message for everybody. Throws an `ApiError`.
  Future<void> delete(String messageId);

  /// Says that the person writes, or stopped.
  void typing(String conversationId, {required bool isTyping});

  /// Who of these is online, besides the others of the direct conversations.
  Future<void> watchPresence(Iterable<String> userIds);

  /// Asks the other one for attention; false when it couldn't be sent.
  Future<bool> poke(String conversationId);

  /// Takes a conversation as the API sent it.
  void upsert(Conversation conversation);

  /// Forgets a conversation.
  void remove(String conversationId);

  /// Stops everything. What is on the phone stays.
  Future<void> dispose();
}

/// The chat repository of the current person and organization; null while
/// there is none.
final chatRepositoryProvider = Provider<ChatRepository?>((ref) {
  final scope = ref.watch(chatScopeProvider);
  if (scope == null) return null;
  final sdk = ref.watch(apiClientProvider).sdk;
  final repository = ChatRepositoryRemote(
    userId: scope.userId,
    documentName: '${scope.organizationId}-${scope.userId}',
    conversations: sdk.getConversationsApi(),
    messages: sdk.getMessagesApi(),
    files: sdk.getFilesApi(),
    presence: sdk.getPresenceApi(),
    live: ref.watch(liveConnectionProvider),
    store: ref.watch(chatStoreProvider),
    transfer: ref.watch(fileTransferProvider),
  );
  ref.onDispose(repository.dispose);
  return repository;
});

/// The state of the chats, for whoever shows something of it.
final chatProvider = NotifierProvider<ChatNotifier, ChatSnapshot>(
  ChatNotifier.new,
);

/// Follows the repository.
class ChatNotifier extends Notifier<ChatSnapshot> {
  @override
  ChatSnapshot build() {
    final repository = ref.watch(chatRepositoryProvider);
    if (repository == null) return const ChatSnapshot();
    final subscription = repository.changes.listen((next) => state = next);
    ref.onDispose(subscription.cancel);
    return repository.current;
  }
}
