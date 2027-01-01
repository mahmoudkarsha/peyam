import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/chat/chat_repository.dart';
import 'package:mobile/data/repositories/chat/chat_scope.dart';
import 'package:mobile/data/repositories/chat/conversation_repository.dart';
import 'package:mobile/data/repositories/media/media_repository.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/shared/http/retry_failed_load.dart';
import 'package:mobile/shared/files/attachment_source.dart';

/// The conversation with this ID; null when it is gone.
final conversationProvider = Provider.autoDispose.family<Conversation?, String>(
  (ref, id) => ref.watch(chatProvider).conversation(id),
);

/// Who is signed in.
final ownIdProvider = Provider.autoDispose<String>(
  (ref) => ref.watch(chatScopeProvider)?.userId ?? '',
);

/// Who of the others is online, and when they were there.
final presenceProvider =
    Provider.autoDispose<
      ({Set<String> online, Map<String, DateTime> lastSeen})
    >((ref) {
      final chat = ref.watch(chatProvider);
      return (online: chat.online, lastSeen: chat.lastSeen);
    });

/// Who the person saved already.
final contactIdsProvider = FutureProvider.autoDispose<Set<String>>(
  (ref) async => {
    for (final person
        in await ref.watch(conversationRepositoryProvider)?.contacts() ??
            const <Person>[])
      person.userId,
  },
  retry: retryFailedLoad,
);

/// The profile of somebody else.
final memberProfileProvider = FutureProvider.autoDispose
    .family<MemberProfile?, String>(
      (ref, userId) async =>
          ref.watch(conversationRepositoryProvider)?.profile(userId),
      retry: retryFailedLoad,
    );

/// Everything about one conversation.
class ConversationInfoViewModel
    extends AsyncNotifier<List<ConversationMember>> {
  /// Of the conversation with this ID.
  ConversationInfoViewModel(this.conversationId);

  /// Which one.
  final String conversationId;

  ConversationRepository get _repository =>
      ref.read(conversationRepositoryProvider)!;

  @override
  Future<List<ConversationMember>> build() async {
    final repository = ref.watch(conversationRepositoryProvider);
    // Loaded again when somebody joins or leaves.
    final shape = ref.watch(
      conversationProvider(conversationId)
          .select((c) => (c?.type, c?.memberCount, c?.myRole)),
    );
    if (repository == null ||
        shape.$1 == null ||
        shape.$1 == ConversationType.direct) {
      return const [];
    }
    final members = await repository.members(conversationId);
    unawaited(
      ref.read(chatRepositoryProvider)?.watchPresence([
        for (final m in members) m.person.userId,
      ]),
    );
    return members;
  }

  /// Changes the name.
  Future<void> rename(String name) => _repository.rename(conversationId, name);

  /// Chooses a picture and sets it; false when nothing was chosen.
  Future<bool> changePicture(AttachmentSource source) async {
    final picked = await ref.read(mediaRepositoryProvider).pick(source);
    if (picked.isEmpty) return false;
    await _repository.setPicture(conversationId, picked.first);
    return true;
  }

  /// Removes the picture.
  Future<void> removePicture() => _repository.removePicture(conversationId);

  /// Removes somebody.
  Future<void> removeMember(String userId) async {
    await _repository.removeMember(conversationId, userId);
    ref.invalidateSelf();
  }

  /// Makes somebody an admin, or a member.
  Future<void> setRole(String userId, ConversationRole role) async {
    await _repository.setRole(conversationId, userId, role);
    ref.invalidateSelf();
  }

  /// Leaves.
  Future<void> leave() => _repository.leave(conversationId);

  /// Deletes it for everybody.
  Future<void> delete() => _repository.delete(conversationId);

  /// Saves every message where the person chooses; false when they didn't.
  Future<bool> export(Conversation conversation) async {
    final content = await _repository.export(conversation);
    final day = DateTime.now().toIso8601String().substring(0, 10);
    return ref
        .read(mediaRepositoryProvider)
        .saveText('${conversation.title}-$day.json', content);
  }

  /// Saves the other one of a direct conversation.
  Future<void> addContact(Person person) async {
    await _repository.addContact(person);
    ref.invalidate(contactIdsProvider);
  }

  /// False when it couldn't be sent.
  Future<bool> poke() async =>
      await ref.read(chatRepositoryProvider)?.poke(conversationId) ?? false;
}

/// The view model of one conversation's page.
final conversationInfoViewModelProvider = AsyncNotifierProvider.autoDispose
    .family<ConversationInfoViewModel, List<ConversationMember>, String>(
      ConversationInfoViewModel.new,
      retry: retryFailedLoad,
    );
