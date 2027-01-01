import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/domain/models/session.dart';
import 'package:mobile/shared/files/file_opening.dart';
import 'package:mobile/ui/core/ui/chat_texts.dart';

import '../../testing/accessibility.dart';
import '../../testing/app.dart';
import '../../testing/chats.dart';
import '../../testing/fakes/me.dart';

Conversation _group({Message? last}) => Conversation(
  id: 'c2',
  type: ConversationType.group,
  name: 'Team',
  myRole: ConversationRole.admin,
  memberCount: 3,
  lastNumber: 1,
  unreadCount: 0,
  lastActivityAt: DateTime.now().subtract(const Duration(days: 2)),
  lastMessage: last,
);

void main() {
  Future<TestApp> open(
    WidgetTester tester,
    ChatSnapshot chats, {
    String route = '/chats',
    Brightness brightness = Brightness.light,
    String language = 'en',
  }) async {
    final app = TestApp(SignedIn(testMe()));
    app.chat.current = chats;
    await app.pump(
      tester,
      route: route,
      brightness: brightness,
      language: language,
    );
    return app;
  }

  ChatSnapshot chats(
    Conversation conversation, {
    List<Outgoing> outbox = const [],
    Map<String, History> histories = const {},
    Set<String> online = const {},
  }) => ChatSnapshot(
    conversations: [conversation],
    outbox: outbox,
    histories: histories,
    online: online,
    isLoaded: true,
    isConnected: true,
  );

  for (final brightness in Brightness.values) {
    testWidgets('the list marks what could not be sent (${brightness.name})', (
      tester,
    ) async {
      final app = await open(
        tester,
        chats(
          _group(last: testMessage(1, conversationId: 'c2')),
          outbox: [
            Outgoing(
              clientMessageId: 'x',
              conversationId: 'c2',
              type: MessageType.text,
              createdAt: DateTime.now(),
              state: OutgoingState.failed,
              text: 'no',
            ),
          ],
        ),
        brightness: brightness,
      );

      expect(find.bySemanticsLabel(RegExp('Not sent')), findsOneWidget);
      await expectAccessible(tester);
      await app.settle(tester);
    });
  }

  testWidgets('the list says who wrote last, and the weekday', (tester) async {
    await open(tester, chats(_group(last: testMessage(1, sender: me))));
    expect(find.textContaining('You: Silav'), findsOneWidget);
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    final day = DateTime.now().subtract(const Duration(days: 2)).weekday;
    expect(find.text(days[day - 1]), findsOneWidget);
  });

  testWidgets('a group shows the first name of who wrote last', (tester) async {
    await open(tester, chats(_group(last: testMessage(1))));

    expect(find.textContaining('Aram: Silav'), findsOneWidget);
  });

  testWidgets('the members: admins first, and nothing on oneself', (
    tester,
  ) async {
    final app = TestApp(SignedIn(testMe()));
    app.chat.current = chats(_group(), online: {'user-2'});
    app.conversations.people = const [
      ConversationMember(
        person: Person(userId: 'user-3', name: 'Beritan'),
        role: ConversationRole.member,
      ),
      ConversationMember(
        person: Person(userId: 'user-2', name: 'Aram'),
        role: ConversationRole.member,
      ),
      ConversationMember(person: me, role: ConversationRole.admin),
    ];
    await app.pump(tester, route: '/chats/c2/info');

    expect(find.text('Sara (You)'), findsOneWidget);
    double top(String text) => tester.getTopLeft(find.text(text)).dy;
    expect(top('Sara (You)'), lessThan(top('Aram')));
    expect(top('Aram'), lessThan(top('Beritan')));
    expect(find.byTooltip('Actions for Sara'), findsNothing);
    expect(find.byTooltip('Actions for Aram'), findsOneWidget);
    expect(find.text('online'), findsOneWidget);
    expect(app.chat.calls, contains('watch user-3,user-2,user-1'));
  });

  testWidgets('the other one: bio, presence, and no second contact', (
    tester,
  ) async {
    final app = TestApp(SignedIn(testMe()));
    app.chat.current = chats(testDirect(), online: {aram.userId});
    app.conversations.profiles[aram.userId] = const MemberProfile(
      bio: 'In the office',
    );
    app.conversations.saved.add(aram);
    await app.pump(tester, route: '/chats/c1/info');

    expect(find.text('In the office'), findsOneWidget);
    expect(find.text('online'), findsOneWidget);
    expect(find.text('Add contact'), findsNothing);
  });

  testWidgets('contacts are filtered, and removing asks first', (tester) async {
    final app = TestApp(SignedIn(testMe()));
    app.conversations.saved.addAll(const [
      aram,
      Person(userId: 'user-3', name: 'Beritan', handle: 'beri'),
    ]);
    await app.pump(tester, route: '/contacts');

    await tester.enterText(find.byType(TextField).last, '@ber');
    await app.settle(tester);
    expect(find.text('Beritan'), findsOneWidget);
    expect(find.text('Aram Qadir'), findsNothing);

    await tester.tap(find.byTooltip('Remove Beritan from contacts'));
    await app.settle(tester);
    expect(app.conversations.calls, isNot(contains('forget user-3')));
    await tester.tap(find.text('Remove'));
    await app.settle(tester);
    expect(app.conversations.calls, contains('forget user-3'));
  });

  testWidgets('a file opens in another app, or it is said why not', (
    tester,
  ) async {
    final file = testMessage(
      1,
      type: MessageType.file,
      text: null,
      file: const FileRef(
        id: 'f1',
        name: 'plan.pdf',
        contentType: 'application/pdf',
        sizeBytes: 10,
      ),
    );
    final app = await open(
      tester,
      chats(
        testDirect(),
        histories: {
          'c1': History(isLoaded: true, messages: [file]),
        },
      ),
      route: '/chats/c1',
    );

    await tester.tap(find.textContaining('plan.pdf'));
    await app.settle(tester);
    expect(app.media.calls, contains('open missing/f1 application/pdf'));

    app.media.opening = FileOpening.noApp;
    await tester.tap(find.textContaining('plan.pdf'));
    await app.settle(tester);
    expect(
      find.text('No app on this phone can open this file.'),
      findsOneWidget,
    );
  });

  test('one to three emoji are large, other texts are not', () {
    for (final text in ['👍', '❤️', '👨‍👩‍👧 🎉', '🇮🇶🎉✨', '1️⃣']) {
      expect(isEmojiOnly(text.replaceAll(' ', '')), isTrue, reason: text);
    }
    for (final text in ['', 'ok', '👍 ok', '🎉🎉🎉🎉', '123']) {
      expect(isEmojiOnly(text), isFalse, reason: text);
    }
  });

  const reasons = {
    'SIGNED_OUT': 'You were signed out.',
    'SIGNED_IN_ELSEWHERE': 'You signed in on another device.',
    'SIGNED_OUT_BY_ADMIN': 'An administrator signed you out.',
    'ACCOUNT_BLOCKED': 'Your account was blocked.',
    'MEMBERSHIP_ENDED': 'You are no longer a member of this organization.',
    'SERVER_STOPPING': 'Your session has ended. Please sign in again.',
  };
  for (final MapEntry(key: reason, value: text) in reasons.entries) {
    testWidgets('the sign-in says why: $reason', (tester) async {
      final app = TestApp(SignedIn(testMe()));
      await app.pump(tester, route: '/chats');

      app.live.end(reason);
      app.session.emit(const SignedOut(ended: true));
      await app.settle(tester);

      expect(app.session.calls, contains('endedBecause $reason'));
      expect(find.text(text), findsOneWidget);
    });
  }
}
