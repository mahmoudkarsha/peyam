import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:mobile/data/repositories/chat/chat_json.dart';
import 'package:mobile/data/repositories/chat/chat_repository.dart';
import 'package:mobile/data/repositories/chat/conversation_repository.dart';
import 'package:mobile/data/services/chat_store.dart';
import 'package:mobile/data/services/merge_patch.dart';
import 'package:mobile/shared/errors/api_error.dart';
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
    required this._messages,
    required this._files,
    required this._dio,
    required this._store,
  });

  /// Who is signed in.
  final String userId;

  /// The name of the document with the copy of the contacts.
  final String contactsName;

  final ChatRepository _chat;
  final api.ConversationsApi _conversations;
  final api.MembersApi _members;
  final api.MessagesApi _messages;
  final api.FilesApi _files;

  /// For merge patches that remove a value.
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
    final changed = await mergePatch(
      _dio,
      '/v1/conversations/${Uri.encodeComponent(conversationId)}',
      {'pictureFileId': null},
    );
    _chat.upsert(conversationFrom(changed));
  }

  @override
  Future<String> export(Conversation conversation) async {
    final all = <Message>[];
    int? before;
    for (var hasMore = true; hasMore;) {
      final page = (await _messages.listMessages(
        conversationId: conversation.id,
        limit: 100,
        beforeNumber: before,
      )).data!;
      final older = [for (final m in page.items) messageFrom(m.toJson())]
        ..sort((a, b) => a.number.compareTo(b.number));
      all.insertAll(0, older);
      before = older.firstOrNull?.number;
      hasMore = page.hasMore && before != null;
    }
    return const JsonEncoder.withIndent('  ').convert({
      'exportedAt': DateTime.now().toUtc().toIso8601String(),
      'conversation': {
        'id': conversation.id,
        'type': conversation.type.name.toUpperCase(),
        'title': conversation.title,
      },
      'messages': [
        for (final m in all)
          {
            'at': m.createdAt.toUtc().toIso8601String(),
            'from': m.sender.name,
            'type': m.type.name.toUpperCase(),
            'text': m.text,
            'file': m.file?.name,
            'deleted': m.isDeleted,
            'edited': m.editedAt != null,
          },
      ],
    });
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
  Future<MemberProfile?> profile(String userId) async {
    final list = (await _members.listMemberProfiles(userId: [userId])).data!;
    final found = list.items.firstOrNull;
    if (found == null) return null;
    return MemberProfile(
      bio: found.bio,
      isOnline: found.online,
      lastSeen: found.lastSeenAt,
    );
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
    final all = <Person>[];
    try {
      String? cursor;
      do {
        final page = (await _members.listContacts(
          limit: 100,
          cursor: cursor,
        )).data!;
        cursor = page.nextCursor;
        all.addAll(page.items.map((p) => personFrom(p.toJson())));
      } while (cursor != null);
    } on ApiError catch (error) {
      // Without a connection the copy on the phone is shown.
      final copy = error.hasNoAnswer ? await _copy() : null;
      if (copy == null) rethrow;
      return copy;
    }
    await _save(all);
    return all;
  }

  Future<List<Person>?> _copy() async {
    final document = await _store.read(contactsName);
    if (document == null) return null;
    return [
      for (final person in document['people'] as List? ?? <Object>[])
        personFrom((person as Map).cast()),
    ];
  }

  Future<void> _save(List<Person> people) => _store.write(contactsName, {
    'people': [for (final person in people) personJson(person)],
  });

  @override
  Future<void> addContact(Person person) async {
    await _members.addContact(userId: person.userId);
  }

  @override
  Future<void> removeContact(String userId) async {
    await _members.removeContact(userId: userId);
  }
}
