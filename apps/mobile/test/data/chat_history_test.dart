import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/data/repositories/chat/chat_repository.dart';

import '../../testing/fakes/api_adapter.dart';
import '../../testing/fakes/chat_rig.dart';

void main() {
  late ChatRig rig;

  setUp(() => rig = ChatRig());

  const path = 'GET /v1/conversations/c1/messages';

  List<int> numbers(ChatRepository chat) => [
    for (final m in chat.current.histories['c1']!.messages) m.number,
  ];

  Answer page(List<int> items, {bool hasMore = false}) => Answer({
    'items': [for (final n in items) wireMessage(n)],
    'hasMore': hasMore,
  });

  test('older messages come in front of those that are there', () async {
    rig.api.answers[path] = page([5, 6], hasMore: true);
    final chat = await rig.opened();
    rig.api.answers[path] = page([3, 4]);

    await chat.loadOlder('c1');

    expect(numbers(chat), [3, 4, 5, 6]);
    expect(chat.current.histories['c1']!.hasMore, isFalse);
    expect(rig.api.requests.last.uri.queryParameters['beforeNumber'], '5');

    // There is nothing older: nothing more is asked.
    final asked = rig.api.requests.length;
    await chat.loadOlder('c1');
    await chat.loadOlder('unknown');
    expect(rig.api.requests, hasLength(asked));
  });

  test('a page that does not come is marked as failed', () async {
    rig.api.answers[path] = page([5], hasMore: true);
    final chat = await rig.opened();
    rig.api.isOffline = true;

    await chat.loadOlder('c1');
    await chat.loadHistory('c9');

    expect(chat.current.histories['c1']!.failed, isTrue);
    expect(chat.current.histories['c1']!.isLoading, isFalse);
    expect(chat.current.histories['c9']!.failed, isTrue);
    expect(numbers(chat), [5]);
  });

  test('opening a loaded history asks only for what is newer', () async {
    final chat = await rig.opened();
    rig.api.answers[path] = page([2]);

    await chat.loadHistory('c1');

    expect(numbers(chat), [1, 2]);
    expect(rig.api.requests.last.uri.queryParameters['afterNumber'], '1');

    rig.api.isOffline = true;
    await chat.loadHistory('c1');
    expect(numbers(chat), [1, 2]);
  });

  test('a gap between live messages is filled', () async {
    final chat = await rig.opened();
    rig.api.answers[path] = page([2, 3]);

    rig.live.emit('MESSAGE_CREATED', {'message': wireMessage(3)});
    await pumpEventQueue();

    expect(numbers(chat), [1, 2, 3]);
  });

  test('a first load without a connection says that it failed', () async {
    rig.api.isOffline = true;
    final chat = rig.repository();

    await chat.start();

    expect(chat.current.loadFailed, isTrue);
    expect(chat.current.conversations, isEmpty);

    rig.api.isOffline = false;
    await chat.refresh();
    expect(chat.current.loadFailed, isFalse);
    expect(chat.current.conversations.single.id, 'c1');
  });

  test('loading the list again completes a history that was behind', () async {
    rig.api.answers['GET /v1/conversations'] = Answer({
      'items': [wireConversation()],
      'changesCursor': 'cursor-1',
    });
    final chat = await rig.opened();
    rig.api.answers['GET /v1/conversations'] = Answer({
      'items': [wireConversation(lastNumber: 2)],
      'changesCursor': 'cursor-9',
    });
    rig.api.answers[path] = page([2]);

    await chat.refresh();

    // The history that was behind is completed.
    expect(numbers(chat), [1, 2]);
    expect(chat.current.conversations.single.lastNumber, 2);
  });

  test('coming back applies what changed in the meantime', () async {
    final chat = await rig.opened();
    rig.api.answers['GET /v1/changes'] = Answer({
      'conversations': [wireConversation(id: 'c2', lastNumber: 0)],
      'messages': [wireMessage(1, text: 'edited meanwhile')],
      'removedConversationIds': <Object>[],
      'nextCursor': 'cursor-3',
      'hasMore': false,
    });

    await chat.resume();

    expect(rig.live.calls, contains('reconnectNow'));
    expect(chat.current.conversations.map((c) => c.id), contains('c2'));
    expect(
      chat.current.histories['c1']!.messages.single.text,
      'edited meanwhile',
    );

    rig.api.answers['GET /v1/changes'] = const Answer({
      'conversations': <Object>[],
      'messages': <Object>[],
      'removedConversationIds': ['c1'],
      'nextCursor': 'cursor-4',
      'hasMore': false,
    });
    await chat.resume();

    expect(chat.current.conversations.map((c) => c.id), ['c2']);
    expect(chat.current.histories, isEmpty);
    expect(rig.api.requests.last.uri.queryParameters, isNotEmpty);
  });

  test('after too long away everything is loaded again', () async {
    final chat = await rig.opened();
    rig.api.answers['GET /v1/changes'] = Answer.problem(
      410,
      'CHANGES_CURSOR_EXPIRED',
    );
    rig.api.requests.clear();

    await chat.resume();

    expect(rig.api.calls, contains('GET /v1/conversations'));
    expect(chat.current.histories, isEmpty);
    expect(chat.current.conversations.single.id, 'c1');
  });
}
