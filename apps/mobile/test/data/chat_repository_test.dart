import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/data/repositories/chat/chat_repository_remote.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:mobile/data/services/file_transfer.dart';
import 'package:mobile/domain/models/chat.dart';

import '../../testing/fakes/api_adapter.dart';
import '../../testing/fakes/chat_store_fake.dart';
import '../../testing/fakes/live_connection_fake.dart';
import '../../testing/fakes/session_store_fake.dart';

const aram = {'userId': 'user-2', 'name': 'Aram'};
const sara = {'userId': 'user-1', 'name': 'Sara'};

Map<String, Object> message(
  int number, {
  Map<String, Object> sender = aram,
  String? clientMessageId,
  String text = 'Silav',
}) => {
  'id': 'm$number',
  'clientMessageId': clientMessageId ?? 'k$number',
  'conversationId': 'c1',
  'number': number,
  'sender': sender,
  'type': 'TEXT',
  'text': text,
  'createdAt': '2026-12-31T10:00:00Z',
  'changedAt': '2026-12-31T10:00:00Z',
};

Map<String, Object> conversation({int lastNumber = 1, int unread = 1}) => {
  'id': 'c1',
  'type': 'DIRECT',
  'otherMember': aram,
  'myRole': 'MEMBER',
  'memberCount': 2,
  'lastNumber': lastNumber,
  'unreadCount': unread,
  'myDeliveredNumber': 0,
  'myReadNumber': 0,
  'lastActivityAt': '2026-12-31T10:00:00Z',
  'createdAt': '2026-12-01T10:00:00Z',
};

void main() {
  late ApiAdapter api;
  late ChatStoreFake phone;
  late LiveConnectionFake live;
  late ApiClient client;

  setUp(() {
    api = ApiAdapter({
      'GET /v1/conversations': Answer({
        'items': [conversation()],
        'changesCursor': 'cursor-1',
      }),
      'GET /v1/conversations/c1/messages': Answer({
        'items': [message(1)],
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
    phone = ChatStoreFake();
    live = LiveConnectionFake();
    client = ApiClient(
      baseUrl: 'https://api.example.com',
      store: SessionStoreFake('t'),
      language: () => 'en',
      report: (_) {},
      adapter: api,
    );
    addTearDown(client.close);
  });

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
      transfer: FileTransfer(api: client.dio),
    );
    addTearDown(made.dispose);
    return made;
  }

  /// The server takes what is sent over the live connection.
  void accept() {
    var number = 1;
    live
      ..isConnected = true
      ..answer = (type, data) {
        if (type != 'MESSAGE_SEND') return {'ok': true};
        final sent = data['message'] as Map<String, dynamic>;
        return {
          'ok': true,
          'message': message(
            ++number,
            sender: sara,
            clientMessageId: sent['clientMessageId'] as String,
            text: sent['text'] as String,
          ),
        };
      };
  }

  List<Object?> sentTexts() => [
    for (final (type, data) in live.sent)
      if (type == 'MESSAGE_SEND') (data['message'] as Map)['text'],
  ];

  test('the list is loaded and stays on the phone', () async {
    final chat = repository();
    await chat.start();
    await chat.loadHistory('c1');

    expect(chat.current.conversations.single.otherMember!.name, 'Aram');
    expect(chat.current.unreadCount, 1);

    // The app closes and opens again without a connection.
    chat.pause();
    await pumpEventQueue();
    api.isOffline = true;
    final again = repository();
    await again.start();

    expect(again.current.conversations.single.id, 'c1');
    expect(again.current.histories['c1']!.messages.single.text, 'Silav');
    expect(again.current.loadFailed, isFalse);
  });

  test('what waits goes out once and in its order', () async {
    final chat = repository();
    await chat.start();
    api.isOffline = true;

    await chat.send('c1', type: MessageType.text, text: 'one');
    await chat.send('c1', type: MessageType.text, text: 'two');

    expect(chat.current.outbox.map((o) => o.text), ['one', 'two']);
    expect(chat.current.outbox.first.state, OutgoingState.waiting);
    final ids = [for (final o in chat.current.outbox) o.clientMessageId];
    expect(ids.toSet(), hasLength(2));

    // The app closed in between: the queue is on the phone.
    chat.pause();
    await pumpEventQueue();
    await chat.dispose();
    api.isOffline = false;
    accept();
    live.sent.clear();
    final again = repository();
    await again.start();
    live.setConnected(value: true);
    await pumpEventQueue();

    expect(sentTexts(), ['one', 'two']);
    expect([
      for (final (type, data) in live.sent)
        if (type == 'MESSAGE_SEND') (data['message'] as Map)['clientMessageId'],
    ], ids);
    expect(again.current.outbox, isEmpty);
  });

  test('a refused message stays and says why', () async {
    final chat = repository();
    await chat.start();
    live
      ..isConnected = true
      ..answer = (type, data) => {
        'ok': false,
        'problem': {'status': 403, 'code': 'CONVERSATION_READ_ONLY'},
      };

    await chat.send('c1', type: MessageType.text, text: 'hello');
    await pumpEventQueue();

    final item = chat.current.outbox.single;
    expect(item.state, OutgoingState.failed);
    expect(item.errorCode, 'CONVERSATION_READ_ONLY');

    await chat.discard(item.clientMessageId);
    expect(chat.current.outbox, isEmpty);
  });

  test('without a live connection a message goes over HTTP', () async {
    api.answers['POST /v1/conversations/c1/messages'] = Answer(
      message(2, sender: sara),
      201,
    );
    final chat = repository();
    await chat.start();

    await chat.send('c1', type: MessageType.text, text: 'Silav');
    await pumpEventQueue();

    final request = api.requests.lastWhere((r) => r.method == 'POST');
    expect(
      (jsonDecode(request.data as String) as Map)['clientMessageId'],
      isNotEmpty,
    );
  });

  test('live events change the list, and an open one is read', () async {
    final chat = repository();
    await chat.start();
    await chat.loadHistory('c1');
    live.isConnected = true;
    chat.setOpen('c1');
    expect(chat.current.unreadCount, 0);

    live.emit('MESSAGE_CREATED', {'message': message(2, text: 'new')});

    expect(chat.current.histories['c1']!.messages.last.text, 'new');
    expect(chat.current.unreadCount, 0);
    expect(live.sent.last.$1, 'RECEIPT_SEND');

    live.emit('CONVERSATION_REMOVED', {'conversationId': 'c1'});
    expect(chat.current.conversations, isEmpty);
    expect(chat.current.histories, isEmpty);
  });
}
