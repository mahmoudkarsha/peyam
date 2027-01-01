import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/chat/chat_repository.dart';
import 'package:mobile/data/repositories/chat/chat_scope.dart';
import 'package:mobile/data/repositories/chat/conversation_repository_remote.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:mobile/data/services/chat_store.dart';
import 'package:mobile/domain/models/chat.dart';

/// Making and managing conversations, and the people a person knows. Every
/// method that asks the API throws an `ApiError`.
abstract interface class ConversationRepository {
  /// The direct conversation with somebody; its ID.
  Future<String> openDirect(String userId);

  /// A new group or channel; its ID.
  Future<String> create({
    required ConversationType type,
    required String name,
    required List<String> userIds,
  });

  /// Changes the name.
  Future<void> rename(String conversationId, String name);

  /// Sets the picture from a file on the phone.
  Future<void> setPicture(String conversationId, Attachment picture);

  /// Removes the picture.
  Future<void> removePicture(String conversationId);

  /// Every message of the conversation as JSON, to keep outside the app. The
  /// same content as the web app's export.
  Future<String> export(Conversation conversation);

  /// Who is in it.
  Future<List<ConversationMember>> members(String conversationId);

  /// What somebody says about themselves, and when they were last there; null
  /// when they are no member.
  Future<MemberProfile?> profile(String userId);

  /// Adds people.
  Future<void> addMembers(String conversationId, List<String> userIds);

  /// Removes somebody.
  Future<void> removeMember(String conversationId, String userId);

  /// Makes somebody an admin, or a member.
  Future<void> setRole(
    String conversationId,
    String userId,
    ConversationRole role,
  );

  /// Leaves a group or channel.
  Future<void> leave(String conversationId);

  /// Deletes a group or channel for everybody.
  Future<void> delete(String conversationId);

  /// The person with this handle, or null.
  Future<Person?> findByHandle(String handle);

  /// The people that the person saved, by name. Kept at the API, and copied
  /// to the phone for use without a connection.
  Future<List<Person>> contacts();

  /// Saves somebody.
  Future<void> addContact(Person person);

  /// Forgets somebody.
  Future<void> removeContact(String userId);
}

/// The conversation repository of the current scope; null while there is none.
final conversationRepositoryProvider = Provider<ConversationRepository?>((ref) {
  final scope = ref.watch(chatScopeProvider);
  final chat = ref.watch(chatRepositoryProvider);
  if (scope == null || chat == null) return null;
  final client = ref.watch(apiClientProvider);
  return ConversationRepositoryRemote(
    userId: scope.userId,
    contactsName: 'contacts-${scope.organizationId}-${scope.userId}',
    chat: chat,
    conversations: client.sdk.getConversationsApi(),
    members: client.sdk.getMembersApi(),
    messages: client.sdk.getMessagesApi(),
    files: client.sdk.getFilesApi(),
    dio: client.dio,
    store: ref.watch(chatStoreProvider),
  );
});
