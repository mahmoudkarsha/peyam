import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/data/repositories/chat/chat_repository_remote.dart';
import 'package:mobile/data/repositories/chat/conversation_repository_remote.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:mobile/data/services/file_transfer.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/shared/errors/api_error.dart';

import '../../testing/chats.dart';
import '../../testing/fakes/api_adapter.dart';
import '../../testing/fakes/chat_store_fake.dart';
import '../../testing/fakes/live_connection_fake.dart';
import '../../testing/fakes/session_store_fake.dart';

Map<String, Object?> _group({String name = 'Team', String? picture}) => {
  'id': 'c2',
  'type': 'GROUP',
  'name': name,
  'pictureFileId': ?picture,
  'myRole': 'ADMIN',
  'memberCount': 3,
  'lastNumber': 0,
  'unreadCount': 0,
  'myDeliveredNumber': 0,
  'myReadNumber': 0,
  'lastActivityAt': '2026-12-31T10:00:00Z',
  'createdAt': '2026-12-01T10:00:00Z',
};

Map<String, Object> _member(String id, String name, String role) => {
  'userId': id,
  'name': name,
  'role': role,
  'joinedAt': '2026-12-01T10:00:00Z',
};

Map<String, Object> _profile(String id, String name) => {
  'userId': id,
  'name': name,
  'handle': name.toLowerCase(),
  'role': 'MEMBER',
  'online': true,
  'bio': 'Here to help',
  'lastSeenAt': '2026-12-31T09:00:00Z',
};

/// Answers a list of messages by where the page starts.
class _Pages extends ApiAdapter {
  Map<String?, Answer> pages = {};

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) {
    final page = pages[options.uri.queryParameters['beforeNumber']];
    if (options.uri.path.endsWith('/messages') && page != null) {
      answers['GET ${options.uri.path}'] = page;
    }
    return super.fetch(options, requestStream, cancelFuture);
  }
}

void main() {
  late _Pages api;
  late ChatStoreFake phone;
  late ChatRepositoryRemote chat;
  late ConversationRepositoryRemote conversations;

  setUp(() {
    api = _Pages();
    phone = ChatStoreFake();
    final client = ApiClient(
      baseUrl: 'https://api.example.com',
      store: SessionStoreFake('t'),
      language: () => 'en',
      report: (_) {},
      adapter: api,
    );
    final sdk = client.sdk;
    chat = ChatRepositoryRemote(
      userId: 'user-1',
      documentName: 'org-1-user-1',
      conversations: sdk.getConversationsApi(),
      messages: sdk.getMessagesApi(),
      files: sdk.getFilesApi(),
      presence: sdk.getPresenceApi(),
      live: LiveConnectionFake(),
      store: phone,
      transfer: FileTransfer(api: client.dio),
    );
    conversations = ConversationRepositoryRemote(
      userId: 'user-1',
      contactsName: 'contacts',
      chat: chat,
      conversations: sdk.getConversationsApi(),
      members: sdk.getMembersApi(),
      messages: sdk.getMessagesApi(),
      files: sdk.getFilesApi(),
      dio: client.dio,
      store: phone,
    );
    addTearDown(() async {
      await chat.dispose();
      client.close();
    });
  });

  Object? body(String method) {
    final data = api.requests.lastWhere((r) => r.method == method).data;
    return data is String ? jsonDecode(data) : data;
  }

  List<String> names() => [
    for (final c in chat.current.conversations) c.name ?? c.id,
  ];

  test('a new group or channel is asked for and shows in the list', () async {
    api.answers['POST /v1/conversations'] = Answer(_group(), 201);

    final id = await conversations.create(
      type: ConversationType.channel,
      name: 'Team',
      userIds: ['user-2'],
    );

    expect(id, 'c2');
    expect(body('POST'), {
      'type': 'CHANNEL',
      'name': 'Team',
      'memberUserIds': ['user-2'],
    });
    expect(names(), ['Team']);

    await conversations.create(
      type: ConversationType.group,
      name: 'Team',
      userIds: ['user-2'],
    );
    expect((body('POST')! as Map)['type'], 'GROUP');
    expect(names(), ['Team']);
  });

  test('a direct conversation is opened for one person', () async {
    api.answers['PUT /v1/direct-conversations/user-2'] = Answer(_group());

    expect(await conversations.openDirect('user-2'), 'c2');

    expect(api.calls.single, 'PUT /v1/direct-conversations/user-2');
    expect(chat.current.conversations.single.id, 'c2');
  });

  test('a new name, members and a picture change the list', () async {
    api.answers['PATCH /v1/conversations/c2'] = Answer(
      _group(name: 'Crew', picture: 'f1'),
    );
    api.answers['POST /v1/conversations/c2/members'] = Answer(
      _group(name: 'Bigger'),
    );
    api.answers['POST /v1/files'] = const Answer({
      'id': 'f1',
      'name': 'a.png',
      'contentType': 'image/png',
      'sizeBytes': 3,
      'purpose': 'CONVERSATION_PICTURE',
      'status': 'READY',
      'createdAt': '2026-12-31T10:00:00Z',
    }, 201);
    final folder = await Directory.systemTemp.createTemp('picture');
    addTearDown(() => folder.delete(recursive: true));
    final file = File('${folder.path}/a.png')..writeAsStringSync('png');

    await conversations.rename('c2', 'Crew');
    expect(names(), ['Crew']);

    await conversations.setPicture(
      'c2',
      Attachment(
        path: file.path,
        name: 'a.png',
        contentType: 'image/png',
        sizeBytes: 3,
      ),
    );
    expect(body('PATCH'), {'pictureFileId': 'f1'});
    expect(chat.current.conversations.single.pictureFileId, 'f1');

    await conversations.addMembers('c2', ['user-3']);
    expect(names(), ['Bigger']);
  });

  test('removing the picture sends an empty value', () async {
    api.answers['PATCH /v1/conversations/c2'] = Answer(_group());
    chat.upsert(testGroup());

    await conversations.removePicture('c2');

    expect(body('PATCH'), {'pictureFileId': null});
    final request = api.requests.single;
    expect(request.contentType, 'application/merge-patch+json');
    expect(chat.current.conversations.single.pictureFileId, isNull);
  });

  test('the members come with their roles', () async {
    api.answers['GET /v1/conversations/c2/members'] = Answer({
      'items': [
        _member('user-1', 'Sara', 'ADMIN'),
        _member('user-2', 'Aram', 'MEMBER'),
      ],
    });

    final members = await conversations.members('c2');

    expect(members.map((m) => (m.person.name, m.role)), [
      ('Sara', ConversationRole.admin),
      ('Aram', ConversationRole.member),
    ]);
  });

  test('a role is changed and a member removed', () async {
    api.answers['PATCH /v1/conversations/c2/members/user-2'] = Answer(
      _member('user-2', 'Aram', 'ADMIN'),
    );

    await conversations.setRole('c2', 'user-2', ConversationRole.admin);
    expect(body('PATCH'), {'role': 'ADMIN'});
    await conversations.setRole('c2', 'user-2', ConversationRole.member);
    expect(body('PATCH'), {'role': 'MEMBER'});

    await conversations.removeMember('c2', 'user-2');
    expect(api.calls.last, 'DELETE /v1/conversations/c2/members/user-2');
  });

  test('leaving and deleting take the conversation away', () async {
    chat
      ..upsert(testGroup())
      ..upsert(testDirect());

    await conversations.leave('c2');

    expect(api.calls.last, 'DELETE /v1/conversations/c2/members/user-1');
    expect(chat.current.conversations.map((c) => c.id), ['c1']);

    await conversations.delete('c1');

    expect(api.calls.last, 'DELETE /v1/conversations/c1');
    expect(chat.current.conversations, isEmpty);
  });

  test('a refused leave keeps the conversation', () async {
    api.answers['DELETE /v1/conversations/c2/members/user-1'] = Answer.problem(
      409,
      'CONVERSATION_LAST_ADMIN',
    );
    chat.upsert(testGroup());

    await expectLater(conversations.leave('c2'), throwsA(isA<ApiError>()));

    expect(chat.current.conversations.single.id, 'c2');
  });

  test('a profile says who the person is and when they were there', () async {
    api.answers['GET /v1/member-profiles'] = Answer({
      'items': [_profile('user-2', 'Aram')],
    });

    final profile = await conversations.profile('user-2');

    expect(profile!.bio, 'Here to help');
    expect(profile.isOnline, isTrue);
    expect(profile.lastSeen, DateTime.utc(2026, 12, 31, 9));

    api.answers['GET /v1/member-profiles'] = const Answer({
      'items': <Object>[],
    });
    expect(await conversations.profile('user-9'), isNull);
  });

  test('a person is found by the handle, written with or without @', () async {
    api.answers['GET /v1/member-profiles'] = Answer({
      'items': [_profile('user-2', 'Aram')],
    });

    final found = await conversations.findByHandle(' @aram ');

    expect(found!.name, 'Aram');
    expect(api.requests.single.uri.queryParameters['handle'], 'aram');

    api.answers['GET /v1/member-profiles'] = const Answer({
      'items': <Object>[],
    });
    expect(await conversations.findByHandle('nobody'), isNull);
  });

  test('contacts are added and forgotten', () async {
    await conversations.addContact(aram);
    await conversations.removeContact('user-2');

    expect(api.calls.first, 'PUT /v1/me/contacts/user-2');
    expect(api.calls.last, 'DELETE /v1/me/contacts/user-2');
  });

  test('the contacts are kept for the time without a connection', () async {
    api.answers['GET /v1/me/contacts'] = Answer({
      'items': [_profile('user-2', 'Aram')],
    });
    expect((await conversations.contacts()).single.name, 'Aram');

    api.isOffline = true;
    final copy = await conversations.contacts();

    expect(copy.single.handle, 'aram');
  });

  test('without a copy, or when refused, the failure is said', () async {
    api.isOffline = true;
    await expectLater(conversations.contacts(), throwsA(isA<ApiError>()));

    api.isOffline = false;
    phone.documents['contacts'] = {'people': <Object>[]};
    api.answers['GET /v1/me/contacts'] = Answer.problem(403, 'FORBIDDEN');
    await expectLater(conversations.contacts(), throwsA(isA<ApiError>()));
  });

  test('an export holds every message, the oldest first', () async {
    Map<String, Object> message(int number) => {
      'id': 'm$number',
      'clientMessageId': 'k$number',
      'conversationId': 'c1',
      'number': number,
      'sender': {'userId': 'user-2', 'name': 'Aram'},
      'type': 'TEXT',
      'text': 'number $number',
      'createdAt': '2026-12-31T10:00:00Z',
      'changedAt': '2026-12-31T10:00:00Z',
    };
    api.pages = {
      null: Answer({
        'items': [message(2)],
        'hasMore': true,
      }),
      '2': Answer({
        'items': [message(1)],
        'hasMore': false,
      }),
    };

    final export = jsonDecode(
      await conversations.export(testDirect()),
    ) as Map<String, dynamic>;

    final messages = export['messages'] as List;
    expect(messages.map((m) => (m as Map)['text']), ['number 1', 'number 2']);
    expect((export['conversation'] as Map)['title'], 'Aram Qadir');
    expect((messages.first as Map)['from'], 'Aram');
    expect((messages.first as Map)['deleted'], isFalse);
    expect(api.requests.last.uri.queryParameters['beforeNumber'], '2');
  });
}
