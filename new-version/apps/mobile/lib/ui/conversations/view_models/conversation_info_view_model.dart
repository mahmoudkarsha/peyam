import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/chat/chat_repository.dart';
import 'package:mobile/data/repositories/chat/conversation_repository.dart';
import 'package:mobile/data/repositories/media/media_repository.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/shared/http/retry_failed_load.dart';
import 'package:mobile/shared/files/attachment_source.dart';

/// The conversation with this ID; null when it is gone.
final conversationProvider = Provider.autoDispose.family<Conversation?, String>(
  (ref, id) => ref.watch(chatProvider).conversation(id),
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
    return repository.members(conversationId);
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
  Future<void> addContact(Person person) => _repository.addContact(person);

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
