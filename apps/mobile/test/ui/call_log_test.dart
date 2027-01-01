import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/domain/models/session.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/ui/calls/widgets/call_screen.dart';

import '../../testing/app.dart';
import '../../testing/chats.dart';
import '../../testing/fakes/me.dart';

Conversation _direct(Message last) => Conversation(
  id: 'c1',
  type: ConversationType.direct,
  myRole: ConversationRole.member,
  memberCount: 2,
  lastNumber: last.number,
  unreadCount: 0,
  lastActivityAt: last.createdAt,
  otherMember: aram,
  lastMessage: last,
);

Message _call({
  Person sender = aram,
  bool missed = false,
  bool recorded = false,
  Duration duration = Duration.zero,
}) => testMessage(
  1,
  sender: sender,
  type: MessageType.call,
  text: null,
  call: CallRecord(
    video: false,
    missed: missed,
    duration: duration,
    recorded: recorded,
  ),
);

void main() {
  /// The list of conversations and then the conversation with this call.
  Future<void> expectCall(
    WidgetTester tester,
    Message message,
    String text,
  ) async {
    final app = TestApp(SignedIn(testMe()));
    app.chat.current = ChatSnapshot(
      conversations: [_direct(message)],
      histories: {
        'c1': History(isLoaded: true, messages: [message]),
      },
      isLoaded: true,
      isConnected: true,
    );
    await app.pump(tester, route: '/chats');
    expect(find.text(text), findsOneWidget);

    app.go('/chats/c1');
    await app.settle(tester);
    expect(find.textContaining('$text · '), findsOneWidget);
  }

  testWidgets('the own call that nobody answered was not missed', (
    tester,
  ) async {
    await expectCall(
      tester,
      _call(sender: me, missed: true),
      'Voice call, no answer',
    );
  });

  testWidgets('the call of somebody else was missed', (tester) async {
    await expectCall(tester, _call(missed: true), 'Missed call · Voice call');
  });

  testWidgets('a call says how long it was and that it is recorded', (
    tester,
  ) async {
    await expectCall(
      tester,
      _call(recorded: true, duration: const Duration(minutes: 61)),
      'Voice call · 1:01:00 · Recorded',
    );
  });

  testWidgets('the timer of a call counts the hours', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: CallDuration(
          since: DateTime.now().subtract(const Duration(minutes: 61)),
        ),
      ),
    );

    expect(find.textContaining('1:01:0'), findsOneWidget);
    // Takes the timer with it.
    await tester.pumpWidget(const SizedBox.shrink());
  });
}
