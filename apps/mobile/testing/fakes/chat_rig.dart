import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/data/repositories/chat/chat_repository_remote.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:mobile/data/services/file_transfer.dart';

import 'api_adapter.dart';
import 'chat_store_fake.dart';
import 'live_connection_fake.dart';
import 'session_store_fake.dart';

/// A message of conversation c1 as the API sends it.
Map<String, Object> wireMessage(
  int number, {
  String sender = 'user-2',
  String? clientMessageId,
  String text = 'Silav',
  Map<String, Object>? more,
}) => {
  'id': 'm$number',
  'clientMessageId': clientMessageId ?? 'k$number',
  'conversationId': 'c1',
  'number': number,
  'sender': {'userId': sender, 'name': 'Somebody'},
  'type': 'TEXT',
  'text': text,
  'createdAt': '2026-12-31T10:00:00Z',
  'changedAt': '2026-12-31T10:00:00Z',
  ...?more,
};

/// A direct conversation c1 with user-2 as the API sends it.
Map<String, Object> wireConversation({
  String id = 'c1',
  int lastNumber = 1,
  int unread = 1,
  int read = 0,
}) => {
  'id': id,
  'type': 'DIRECT',
  'otherMember': {'userId': 'user-2', 'name': 'Aram'},
  'myRole': 'MEMBER',
  'memberCount': 2,
  'lastNumber': lastNumber,
  'unreadCount': unread,
  'myDeliveredNumber': read,
  'myReadNumber': read,
  'lastActivityAt': '2026-12-31T10:00:00Z',
  'createdAt': '2026-12-01T10:00:00Z',
};

/// The chat repository of user-1 with everything behind it pretended.
class ChatRig {
  /// One conversation with one message, and nothing new.
  ChatRig() {
    api = ApiAdapter({
      'GET /v1/conversations': Answer({
        'items': [wireConversation()],
        'changesCursor': 'cursor-1',
      }),
      'GET /v1/conversations/c1/messages': Answer({
        'items': [wireMessage(1)],
        'hasMore': false,
      }),
      'GET /v1/presences': const Answer({'items': <Object>[]}),
      'GET /v1/changes': const Answer({
        'conversations': <Object>[],
        'messages': <Object>[],
        'removedConversationIds': <Object>[],
        'nextCursor': 'cursor-2',
        'hasMore': false,
      }),
    });
    client = ApiClient(
      baseUrl: 'https://api.example.com',
      store: SessionStoreFake('t'),
      language: () => 'en',
      report: (_) {},
      adapter: api,
    );
    addTearDown(client.close);
  }

  /// The pretended API.
  late final ApiAdapter api;

  /// The pretended storage of large files.
  final storage = ApiAdapter();

  /// The client of the pretended API.
  late final ApiClient client;

  /// The documents on the phone.
  final phone = ChatStoreFake();

  /// The live connection.
  final live = LiveConnectionFake();

  /// A repository, as the app makes it when it starts.
  ChatRepositoryRemote repository() {
    final sdk = client.sdk;
    final made = ChatRepositoryRemote(
      userId: 'user-1',
      documentName: 'org-1-user-1',
      conversations: sdk.getConversationsApi(),
      messages: sdk.getMessagesApi(),
      files: sdk.getFilesApi(),
      presence: sdk.getPresenceApi(),
      live: live,
      store: phone,
      transfer: FileTransfer(
        api: client.dio,
        storage: Dio()..httpClientAdapter = _Draining(storage),
      ),
      typingTime: const Duration(milliseconds: 20),
    );
    addTearDown(made.dispose);
    return made;
  }

  /// A repository that has loaded the list and the history of c1.
  Future<ChatRepositoryRemote> opened() async {
    final chat = repository();
    await chat.start();
    await chat.loadHistory('c1');
    return chat;
  }
}

/// Reads what is sent before answering, as a real storage does.
class _Draining implements HttpClientAdapter {
  _Draining(this._next);

  final ApiAdapter _next;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    await requestStream?.drain<void>();
    return _next.fetch(options, null, cancelFuture);
  }

  @override
  void close({bool force = false}) {}
}
