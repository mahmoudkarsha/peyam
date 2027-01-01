import 'package:dio/dio.dart';
import 'package:mobile/data/repositories/chat/chat_json.dart';
import 'package:mobile/data/repositories/chat/chat_repository.dart';
import 'package:mobile/data/repositories/chat/conversation_repository.dart';
import 'package:mobile/data/services/chat_store.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:sdk_api/sdk_api.dart' as api;

/// [ConversationRepository] against the API.
class ConversationRepositoryRemote implements ConversationRepository {
  /// `chat` holds the list that every change goes into.
  ConversationRepositoryRemote({
    required this.userId,
    required this.contactsName,
    required this._chat,
    required this._conversations,
    required this._members,
    required this._files,
    required this._dio,
    required this._store,
  });

  /// Who is signed in.
  final String userId;

  /// The name of the document with the contacts.
  final String contactsName;

  final ChatRepository _chat;
  final api.ConversationsApi _conversations;
  final api.MembersApi _members;
  final api.FilesApi _files;

  /// Only for removing the picture: the generated client can't send `null`.
  final Dio _dio;
  final ChatStore _store;

  String _take(api.Conversation conversation) {
    _chat.upsert(conversationFrom(conversation.toJson()));
    return conversation.id;
  }

  @override
  Future<String> openDirect(String userId) async => _take(
    (await _conversations.openDirectConversation(userId: userId)).data!,
  );

  @override
  Future<String> create({
    required ConversationType type,
    required String name,
    required List<String> userIds,
  }) async => _take(
    (await _conversations.createConversation(
      newConversation: api.NewConversation(
        type: type == ConversationType.channel
            ? api.NewConversationType.CHANNEL
            : api.NewConversationType.GROUP,
        name: name,
        memberUserIds: userIds.toSet(),
      ),
    )).data!,
  );

  @override
  Future<void> rename(String conversationId, String name) async => _take(
    (await _conversations.updateConversation(
      conversationId: conversationId,
      conversationChanges: api.ConversationChanges(name: name),
    )).data!,
  );

  @override
  Future<void> setPicture(String conversationId, Attachment picture) async {
    final file = (await _files.createFile(
      purpose: api.FilePurpose.CONVERSATION_PICTURE,
      file: await MultipartFile.fromFile(picture.path, filename: picture.name),
    )).data!;
    _take(
      (await _conversations.updateConversation(
        conversationId: conversationId,
        conversationChanges: api.ConversationChanges(pictureFileId: file.id),
      )).data!,
    );
  }

  @override
  Future<void> removePicture(String conversationId) async {
    final response = await _dio.patch<Map<String, dynamic>>(
      '/v1/conversations/${Uri.encodeComponent(conversationId)}',
      data: {'pictureFileId': null},
      options: Options(contentType: 'application/merge-patch+json'),
    );
    _chat.upsert(conversationFrom(response.data!));
  }

  @override
  Future<List<ConversationMember>> members(String conversationId) async {
    final all = <ConversationMember>[];
    String? cursor;
    do {
      final page = (await _conversations.listConversationMembers(
        conversationId: conversationId,
        limit: 100,
        cursor: cursor,
      )).data!;
      cursor = page.nextCursor;
      for (final member in page.items) {
        final json = member.toJson();
        all.add(
          ConversationMember(
            person: personFrom(json),
            role: json['role'] == 'ADMIN'
                ? ConversationRole.admin
                : ConversationRole.member,
          ),
        );
      }
    } while (cursor != null);
    return all;
  }

  @override
  Future<void> addMembers(String conversationId, List<String> userIds) async =>
      _take(
        (await _conversations.addConversationMembers(
          conversationId: conversationId,
          newConversationMembers: api.NewConversationMembers(
            userIds: userIds.toSet(),
          ),
        )).data!,
      );

  @override
  Future<void> removeMember(String conversationId, String userId) =>
      _conversations.removeConversationMember(
        conversationId: conversationId,
        userId: userId,
      );

  @override
  Future<void> setRole(
    String conversationId,
    String userId,
    ConversationRole role,
  ) => _conversations.updateConversationMember(
    conversationId: conversationId,
    userId: userId,
    conversationMemberChanges: api.ConversationMemberChanges(
      role: role == ConversationRole.admin
          ? api.ConversationRole.ADMIN
          : api.ConversationRole.MEMBER,
    ),
  );

  @override
  Future<void> leave(String conversationId) async {
    await removeMember(conversationId, userId);
    _chat.remove(conversationId);
  }

  @override
  Future<void> delete(String conversationId) async {
    await _conversations.deleteConversation(conversationId: conversationId);
    _chat.remove(conversationId);
  }

  @override
  Future<Person?> findByHandle(String handle) async {
    final list = (await _members.listMemberProfiles(
      handle: handle.trim().replaceFirst(RegExp('^@'), ''),
    )).data!;
    final found = list.items.firstOrNull;
    return found == null ? null : personFrom(found.toJson());
  }

  @override
  Future<List<Person>> contacts() async {
    final document = await _store.read(contactsName);
    return [
      for (final person in document?['people'] as List? ?? <Object>[])
        personFrom((person as Map).cast()),
    ]..sort((a, b) => a.name.toLowerCase().compareTo(b.name.toLowerCase()));
  }

  Future<void> _save(List<Person> people) => _store.write(contactsName, {
    'people': [for (final person in people) personJson(person)],
  });

  @override
  Future<void> addContact(Person person) async => _save([
    for (final other in await contacts())
      if (other.userId != person.userId) other,
    person,
  ]);

  @override
  Future<void> removeContact(String userId) async => _save([
    for (final other in await contacts())
      if (other.userId != userId) other,
  ]);
}
