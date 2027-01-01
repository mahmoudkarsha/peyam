import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/data/repositories/chat/chat_repository.dart';
import 'package:mobile/domain/models/chat.dart';

import '../../testing/fakes/api_adapter.dart';
import '../../testing/fakes/chat_rig.dart';

void main() {
  late ChatRig rig;

  setUp(() => rig = ChatRig());

  Conversation first(ChatRepository chat) => chat.current.conversations.single;

  Map<String, Object> writes({required bool typing, String user = 'user-2'}) =>
      {
        'conversationId': 'c1',
        'person': {'userId': user, 'name': 'Aram'},
        'typing': typing,
      };

  Iterable<(String, Map<String, dynamic>)> sent(String type) =>
      rig.live.sent.where((s) => s.$1 == type);

  test('somebody who writes is shown until they stop or go quiet', () async {
    final chat = await rig.opened();

    rig.live
      ..emit('TYPING_CHANGED', writes(typing: false))
      ..emit('TYPING_CHANGED', writes(typing: true, user: 'user-1'));
    expect(chat.current.typing['c1'], isNull);

    rig.live.emit('TYPING_CHANGED', writes(typing: true));
    expect(chat.current.typing['c1']!.single.name, 'Aram');

    rig.live.emit('TYPING_CHANGED', writes(typing: false));
    expect(chat.current.typing['c1'], isEmpty);

    rig.live.emit('TYPING_CHANGED', writes(typing: true));
    await Future<void>.delayed(const Duration(milliseconds: 60));
    expect(chat.current.typing['c1'], isEmpty);
  });

  test(
    'that the person writes is said once, and once that they stop',
    () async {
      final chat = await rig.opened();

      chat
        ..typing('c1', isTyping: false)
        ..typing('c1', isTyping: true)
        ..typing('c1', isTyping: true)
        ..typing('c1', isTyping: false);

      expect(sent('TYPING_SEND').map((s) => s.$2['typing']), [true, false]);
    },
  );

  test('a poke goes out, and one that comes in is said', () async {
    final chat = await rig.opened();
    final notices = <ChatNotice>[];
    chat.notices.listen(notices.add);

    expect(await chat.poke('c1'), isFalse);
    rig.live
      ..isConnected = true
      ..answer = (_, _) => {'ok': true};
    expect(await chat.poke('c1'), isTrue);

    rig.live.emit('POKED', {
      'conversationId': 'c1',
      'person': {'userId': 'user-2', 'name': 'Aram'},
    });
    expect((notices.single as Poked).person.name, 'Aram');
  });

  test('who is online is asked for and followed', () async {
    rig.api.answers['GET /v1/presences'] = const Answer({
      'items': [
        {'userId': 'user-2', 'online': true},
        {
          'userId': 'user-3',
          'online': false,
          'lastSeenAt': '2026-12-31T09:00:00Z',
        },
      ],
    });
    final chat = await rig.opened();

    await chat.watchPresence(['user-3']);

    expect(chat.current.online, {'user-2'});
    expect(chat.current.lastSeen['user-3'], DateTime.utc(2026, 12, 31, 9));

    rig.live.emit('PRESENCE_CHANGED', {
      'presence': {
        'userId': 'user-2',
        'online': false,
        'lastSeenAt': '2026-12-31T11:00:00Z',
      },
    });
    expect(chat.current.online, isEmpty);
    expect(chat.current.lastSeen['user-2'], DateTime.utc(2026, 12, 31, 11));

    rig.live.emit('PRESENCE_CHANGED', {
      'presence': {'userId': 'user-2', 'online': true},
    });
    expect(chat.current.online, {'user-2'});
  });

  test('what others have read is marked on the conversation', () async {
    final chat = await rig.opened();

    rig.live.emit('RECEIPT_CHANGED', {
      'receipt': {
        'conversationId': 'c1',
        'userId': 'user-2',
        'deliveredToAllNumber': 1,
        'readByAllNumber': 1,
      },
    });

    expect(first(chat).deliveredToAllNumber, 1);
    expect(first(chat).readByAllNumber, 1);
    expect(first(chat).unreadCount, 1);

    // Read on another device of the same person.
    rig.live.emit('RECEIPT_CHANGED', {
      'receipt': {'conversationId': 'c1', 'userId': 'user-1', 'readNumber': 1},
    });
    expect(first(chat).unreadCount, 0);

    rig.live.emit('RECEIPT_CHANGED', {
      'receipt': {'conversationId': 'gone', 'userId': 'user-1'},
    });
    expect(chat.current.conversations, hasLength(1));
  });

  test('a message that arrives is confirmed, without live over HTTP', () async {
    final chat = await rig.opened();
    await pumpEventQueue();
    rig.api.requests.clear();

    rig.live.emit('MESSAGE_CREATED', {'message': wireMessage(2)});
    await pumpEventQueue();

    expect(first(chat).unreadCount, 2);
    final request = rig.api.requests.single;
    expect(request.uri.path, '/v1/conversations/c1/receipt');
    expect(request.data, contains('"deliveredNumber":2'));
  });

  test('in the back nothing counts as read, until it comes back', () async {
    final chat = await rig.opened();
    rig.live.isConnected = true;
    chat
      ..pause()
      ..setOpen('c1');
    rig.live.emit('MESSAGE_CREATED', {'message': wireMessage(2)});

    expect(first(chat).unreadCount, 2);

    await chat.resume();

    expect(first(chat).unreadCount, 0);
    expect(
      sent('RECEIPT_SEND').last.$2['receipt'],
      containsPair('readNumber', 2),
    );
  });

  test('a message of an unknown conversation loads the list', () async {
    final chat = await rig.opened();
    rig.api.requests.clear();

    rig.live.emit('MESSAGE_CREATED', {
      'message': wireMessage(1, more: {'conversationId': 'c7'}),
    });
    await pumpEventQueue();

    expect(rig.api.calls, contains('GET /v1/conversations'));
    expect(chat.current.conversations.single.id, 'c1');
  });

  test('a changed conversation and message show at once', () async {
    final chat = await rig.opened();

    rig.live
      ..emit('CONVERSATION_CHANGED', {
        'conversation': wireConversation(unread: 5),
      })
      ..emit('MESSAGE_CREATED', {'message': wireMessage(2)})
      ..emit('MESSAGE_CHANGED', {'message': wireMessage(2, text: 'corrected')});

    expect(first(chat).unreadCount, 6);
    expect(first(chat).lastMessage!.text, 'corrected');
  });

  test('losing and getting the connection is shown', () async {
    final chat = await rig.opened();

    rig.live.setConnected(value: true);
    await pumpEventQueue();
    expect(chat.current.isConnected, isTrue);

    rig.live.setConnected(value: false);
    expect(chat.current.isConnected, isFalse);
  });
}
