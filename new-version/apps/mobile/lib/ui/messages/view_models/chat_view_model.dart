import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/chat/chat_repository.dart';
import 'package:mobile/data/repositories/chat/chat_scope.dart';
import 'package:mobile/data/repositories/media/media_repository.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/shared/http/retry_failed_load.dart';
import 'package:mobile/shared/files/attachment_source.dart';
import 'package:mobile/shared/files/file_opening.dart';

/// One open conversation.
class ChatState {
  /// Made from the chat's state.
  const ChatState({
    required this.userId,
    required this.conversation,
    required this.history,
    required this.outbox,
    required this.typing,
    required this.isOnline,
    required this.isConnected,
    this.uploads = const {},
    this.lastSeen,
    this.replyTo,
    this.editing,
  });

  /// Who is signed in.
  final String userId;

  /// Null when it is gone, or not loaded yet.
  final Conversation? conversation;

  /// Its messages.
  final History history;

  /// What waits to be sent here.
  final List<Outgoing> outbox;

  /// Who writes.
  final List<Person> typing;

  /// The other one is online.
  final bool isOnline;

  /// The live connection is up.
  final bool isConnected;

  /// How much of a file is sent, by the ID of its waiting message.
  final Map<String, double> uploads;

  /// When the other one was last there.
  final DateTime? lastSeen;

  /// The message that the next one answers.
  final Message? replyTo;

  /// The message that is being changed.
  final Message? editing;
}

/// One open conversation.
class ChatViewModel extends Notifier<ChatState> {
  /// Of the conversation with this ID.
  ChatViewModel(this.conversationId);

  /// Which one.
  final String conversationId;

  Message? _replyTo;
  Message? _editing;

  ChatRepository? get _chat => ref.read(chatRepositoryProvider);

  @override
  ChatState build() {
    final repository = ref.watch(chatRepositoryProvider);
    if (repository != null) {
      repository.setOpen(conversationId);
      scheduleMicrotask(() => repository.loadHistory(conversationId));
      ref.onDispose(() {
        repository
          ..typing(conversationId, isTyping: false)
          ..setOpen(null);
      });
    }
    ref.listen(chatProvider, (_, next) => state = _of(next));
    return _of(ref.read(chatProvider));
  }

  ChatState _of(ChatSnapshot chat) {
    final conversation = chat.conversation(conversationId);
    final other = conversation?.otherMember?.userId;
    return ChatState(
      userId: ref.read(chatUserProvider),
      conversation: conversation,
      history: chat.histories[conversationId] ?? const History(),
      outbox: [
        for (final item in chat.outbox)
          if (item.conversationId == conversationId) item,
      ],
      typing: chat.typing[conversationId] ?? const [],
      isOnline: chat.online.contains(other),
      lastSeen: chat.lastSeen[other],
      isConnected: chat.isConnected,
      uploads: chat.uploads,
      replyTo: _replyTo,
      editing: _editing,
    );
  }

  void _refresh() => state = _of(ref.read(chatProvider));

  /// The next message answers this one.
  void reply(Message? message) {
    _replyTo = message;
    _editing = null;
    _refresh();
  }

  /// Changes this one.
  void edit(Message? message) {
    _editing = message;
    _replyTo = null;
    _refresh();
  }

  /// Older messages.
  Future<void> loadOlder() async => _chat?.loadOlder(conversationId);

  /// Tries to load again.
  Future<void> load() async => _chat?.loadHistory(conversationId);

  /// The person writes.
  void typing({required bool isTyping}) =>
      _chat?.typing(conversationId, isTyping: isTyping);

  /// Sends the text, or saves the change. Throws an `ApiError` for a change.
  Future<void> submit(String text) async {
    final editing = _editing;
    if (editing != null) {
      await _chat?.edit(editing.id, text);
      edit(null);
      return;
    }
    await _send(MessageType.text, text: text);
  }

  Future<void> _send(MessageType type, {String? text, Attachment? file}) async {
    final replyToId = _replyTo?.id;
    reply(null);
    await _chat?.send(
      conversationId,
      type: type,
      text: text,
      file: file,
      replyToId: replyToId,
    );
  }

  /// A thumbs up.
  Future<void> like() => _send(MessageType.like);

  /// A recorded voice note.
  Future<void> sendVoice(Attachment recording) =>
      _send(MessageType.voice, file: recording);

  /// Lets the person choose files and sends them; the names of those that are
  /// too large. Throws [PermissionRefused].
  Future<({List<String> tooLarge, int? limit})> attach(
    AttachmentSource source,
  ) async {
    final media = ref.read(mediaRepositoryProvider);
    final picked = await media.pick(source);
    if (picked.isEmpty) return (tooLarge: <String>[], limit: null);
    final limit = await media.uploadLimit();
    final tooLarge = <String>[];
    for (final file in picked) {
      if (limit != null && file.sizeBytes > limit) {
        tooLarge.add(file.name);
        continue;
      }
      final kind = file.contentType.split('/').first;
      unawaited(
        _send(switch (kind) {
          'image' => MessageType.image,
          'video' => MessageType.video,
          'audio' => MessageType.audio,
          _ => MessageType.file,
        }, file: file),
      );
    }
    return (tooLarge: tooLarge, limit: limit);
  }

  /// Sends a refused message again.
  Future<void> retry(String id) async => _chat?.retry(id);

  /// Forgets a waiting message.
  Future<void> discard(String id) async => _chat?.discard(id);

  /// Deletes for everybody. Throws an `ApiError`.
  Future<void> delete(String messageId) async => _chat?.delete(messageId);

  /// False when it couldn't be sent.
  Future<bool> poke() async => await _chat?.poke(conversationId) ?? false;
}

/// Saving and sharing the file of a message.
class FileActions {
  /// On the media repository.
  const FileActions(this._media);

  final MediaRepository _media;

  /// Loads the file to the phone, once. Throws an `ApiError`.
  Future<String> load(
    FileRef file, {
    required void Function(double part) onProgress,
  }) => _media.download(file, onProgress: onProgress);

  /// Shows a loaded file in another app.
  Future<FileOpening> open(String path, FileRef file) =>
      _media.open(path, file.contentType);

  /// Opens the share sheet. Throws an `ApiError`.
  Future<void> share(FileRef file) => _media.share(file);

  /// Saves the file; false when the person didn't.
  Future<bool> save(FileRef file) => _media.save(file);
}

/// Saving and sharing.
final fileActionsProvider = Provider<FileActions>(
  (ref) => FileActions(ref.watch(mediaRepositoryProvider)),
);

/// Who is signed in, for which side a message stands on.
final chatUserProvider = Provider<String>(
  (ref) => ref.watch(chatScopeProvider)?.userId ?? '',
);

/// The view model of one conversation.
final chatViewModelProvider = NotifierProvider.autoDispose
    .family<ChatViewModel, ChatState, String>(ChatViewModel.new);

/// A picture or a video of a message.
final mediaProvider = FutureProvider.autoDispose.family<String, String>(
  (ref, fileId) => ref.watch(mediaRepositoryProvider).picture(fileId),
  retry: retryFailedLoad,
);

/// A link that a video player reads.
final videoLinkProvider = FutureProvider.autoDispose.family<String, String>(
  (ref, fileId) => ref.watch(mediaRepositoryProvider).link(fileId),
  retry: retryFailedLoad,
);
