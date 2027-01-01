import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/chat/chat_repository.dart';
import 'package:mobile/data/repositories/session/session_repository.dart';
import 'package:mobile/domain/models/session.dart';
import 'package:mobile/domain/models/chat.dart';

/// The list of conversations and what was searched.
class ConversationsState {
  /// Made from the chat's state.
  const ConversationsState({
    required this.chat,
    this.userId = '',
    this.query = '',
    this.createsGroups = false,
  });

  /// Whether the person may make groups and channels.
  final bool createsGroups;

  /// Who reads the list.
  final String userId;

  /// Everything of the chats.
  final ChatSnapshot chat;

  /// What the person searches.
  final String query;

  /// The conversations that fit.
  List<Conversation> get shown {
    final wanted = query.trim().toLowerCase();
    if (wanted.isEmpty) return chat.conversations;
    return [
      for (final c in chat.conversations)
        if (c.title.toLowerCase().contains(wanted)) c,
    ];
  }

  /// Whether a message of this conversation couldn't be sent.
  bool hasFailed(Conversation conversation) => chat.outbox.any(
    (o) =>
        o.conversationId == conversation.id && o.state == OutgoingState.failed,
  );

  /// Whether the other one of a direct conversation is online.
  bool isOnline(Conversation conversation) =>
      chat.online.contains(conversation.otherMember?.userId);
}

/// The list of conversations.
class ConversationsViewModel extends Notifier<ConversationsState> {
  var _query = '';

  @override
  ConversationsState build() {
    // Another person or organization: the search goes too.
    ref.listen(chatRepositoryProvider, (_, _) => _query = '');
    final session = ref.watch(sessionProvider);
    return ConversationsState(
      chat: ref.watch(chatProvider),
      userId: session is SignedIn ? session.me.id : '',
      query: _query,
      createsGroups: session is SignedIn && session.me.createsGroups,
    );
  }

  /// Filters by name.
  void search(String query) {
    _query = query;
    state = ConversationsState(
      chat: state.chat,
      userId: state.userId,
      query: query,
      createsGroups: state.createsGroups,
    );
  }

  /// Loads again.
  Future<void> refresh() async => ref.read(chatRepositoryProvider)?.refresh();
}

/// The view model of the list.
final conversationsViewModelProvider =
    NotifierProvider<ConversationsViewModel, ConversationsState>(
      ConversationsViewModel.new,
    );

/// Pokes and refused files, for a message at the bottom of any screen.
final chatNoticeProvider = StreamProvider<ChatNotice>(
  (ref) => ref.watch(chatRepositoryProvider)?.notices ?? const Stream.empty(),
);
