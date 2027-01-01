import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/call.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/domain/models/push.dart';
import 'package:mobile/domain/models/session.dart';

import '../../testing/accessibility.dart';
import '../../testing/app.dart';
import '../../testing/chats.dart';
import '../../testing/fakes/call_media_fake.dart';
import '../../testing/fakes/me.dart';

const _azad = Person(userId: 'user-2', name: 'Azad');

CallSession _session({
  CallPhase phase = CallPhase.active,
  bool isGroup = false,
  bool isRecorded = true,
  List<CallMember>? members,
}) => CallSession(
  phase: phase,
  callId: 'call-1',
  conversationId: 'c1',
  title: isGroup ? 'Team' : 'Azad',
  video: true,
  isGroup: isGroup,
  isRecorded: isRecorded,
  startedBy: 'user-1',
  isCameraOn: true,
  canShare: true,
  members:
      members ??
      const [
        CallMember(
          person: Person(userId: 'user-1', name: 'Sara'),
          isSelf: true,
          camera: FakeFeed('own'),
        ),
        CallMember(person: _azad, isMicrophoneOn: false),
      ],
);

void main() {
  Future<TestApp> open(
    WidgetTester tester,
    CallSession session, {
    Brightness brightness = Brightness.light,
    String language = 'en',
  }) async {
    final app = TestApp(SignedIn(testMe()));
    await app.pump(
      tester,
      route: '/chats',
      brightness: brightness,
      language: language,
    );
    app.calls.emit(CallSnapshot(session: session));
    await app.settle(tester);
    return app;
  }

  /// The duration counts on, so nothing "settles": the timer is removed first.
  Future<void> end(WidgetTester tester, TestApp app) async {
    app.calls.emit(const CallSnapshot());
    await app.settle(tester);
  }

  for (final brightness in Brightness.values) {
    testWidgets('a call that rings says it is recorded (${brightness.name})', (
      tester,
    ) async {
      final app = await open(
        tester,
        _session(phase: CallPhase.ringingIn),
        brightness: brightness,
      );

      expect(find.text('Recording'), findsOneWidget);
      expect(find.textContaining('owners of the organization'), findsOneWidget);
      await expectAccessible(tester);
      await app.settle(tester);

      await tester.tap(find.bySemanticsLabel('Accept'));
      await tester.tap(find.bySemanticsLabel('Decline'));
      expect(app.calls.calls, containsAllInOrder(['accept', 'reject']));
      await end(tester, app);
    });

    testWidgets('the word before a recorded call (${brightness.name})', (
      tester,
    ) async {
      final app = await open(
        tester,
        _session(phase: CallPhase.notice),
        brightness: brightness,
      );

      await expectAccessible(tester);
      await app.settle(tester);
      await tester.tap(find.text('Join call'));
      expect(app.calls.calls, contains('confirmRecording'));
      await end(tester, app);
    });

    // No duration while it rings, so `pumpAndSettle` comes to an end.
    testWidgets('a call on its way can be operated (${brightness.name})', (
      tester,
    ) async {
      final app = await open(
        tester,
        _session(phase: CallPhase.ringingOut),
        brightness: brightness,
      );

      await expectAccessible(tester);
      await app.settle(tester);
      for (final label in ['Mute', 'Speaker', 'Camera', 'Hang up']) {
        await tester.ensureVisible(find.bySemanticsLabel(label));
        await tester.tap(find.bySemanticsLabel(label));
      }
      expect(
        app.calls.calls,
        containsAllInOrder(['microphone', 'speaker', 'camera', 'hangUp']),
      );
      await end(tester, app);
    });
  }

  testWidgets('a running call fits right to left', (tester) async {
    final app = await open(tester, _session(), language: 'ar');

    expect(tester.takeException(), isNull);
    expect(
      Directionality.of(tester.element(find.bySemanticsLabel('كتم'))),
      TextDirection.rtl,
    );
    await end(tester, app);
  });

  testWidgets('a moderator mutes, removes and ends for all', (tester) async {
    final app = await open(tester, _session(isGroup: true));

    await tester.tap(find.byTooltip('Participants'));
    await app.settle(tester);
    await tester.tap(find.byTooltip('Options for Azad'));
    await app.settle(tester);
    // The microphone is off already: nothing to mute.
    expect(find.text('Mute Azad'), findsNothing);
    await tester.tap(find.text('Remove Azad from the call'));
    await app.settle(tester);
    await tester.tap(find.text('Remove'));
    await app.settle(tester);
    await tester.tap(find.text('End call for everyone'));
    await app.settle(tester);
    await tester.tap(find.text('End call for everyone').last);
    await app.settle(tester);

    expect(app.calls.calls, containsAllInOrder(['remove user-2', 'endForAll']));
    await end(tester, app);
  });

  testWidgets('a minimised call leaves a bar that says it is recorded', (
    tester,
  ) async {
    final app = await open(tester, _session());

    await tester.tap(find.byTooltip('Minimize'));
    await app.settle(tester);

    expect(find.textContaining('Recording'), findsOneWidget);
    // The controls of the whole screen are gone; the bar keeps the way out.
    expect(find.bySemanticsLabel('Mute'), findsNothing);
    expect(find.bySemanticsLabel('Hang up'), findsOneWidget);

    await tester.tap(find.textContaining('Return to the call'));
    await app.settle(tester);
    expect(find.bySemanticsLabel('Hang up'), findsOneWidget);
    await end(tester, app);
  });

  testWidgets('the bar of a minimised call counts and hangs up', (
    tester,
  ) async {
    final app = await open(tester, _session(isGroup: true));
    // How many are in it stands on the button of the list.
    expect(find.text('2'), findsOneWidget);

    await tester.tap(find.byTooltip('Minimize'));
    await app.settle(tester);
    expect(find.text('0:00'), findsOneWidget);
    await tester.tap(find.bySemanticsLabel('Leave call'));

    expect(app.calls.calls, contains('hangUp'));
    await end(tester, app);
  });

  testWidgets('back minimises the call', (tester) async {
    final app = await open(tester, _session());

    await tester.binding.handlePopRoute();
    await app.settle(tester);

    expect(find.textContaining('Return to the call'), findsOneWidget);
    await end(tester, app);
  });

  testWidgets('how a call ended is said', (tester) async {
    final app = TestApp(SignedIn(testMe()));
    await app.pump(tester, route: '/chats');

    app.calls.say(const CallOver(CallEndReason.answeredElsewhere));
    await app.settle(tester);

    expect(find.text('Answered on another device'), findsOneWidget);
  });

  for (final brightness in Brightness.values) {
    testWidgets('the calls that go on and were (${brightness.name})', (
      tester,
    ) async {
      final app = TestApp(SignedIn(testMe()));
      final conversation = Conversation(
        id: 'c1',
        type: ConversationType.direct,
        myRole: ConversationRole.member,
        memberCount: 2,
        lastNumber: 1,
        unreadCount: 0,
        lastActivityAt: DateTime(2027),
        otherMember: _azad,
      );
      app.chat.current = ChatSnapshot(
        conversations: [conversation],
        isLoaded: true,
        isConnected: true,
      );
      app.history.all = [
        PastCall(
          id: 'm1',
          endedAt: DateTime(2027),
          startedBy: _azad,
          record: const CallRecord(
            video: false,
            missed: true,
            duration: Duration.zero,
            recorded: false,
          ),
          conversationId: 'c1',
          type: ConversationType.direct,
          otherMember: _azad,
        ),
      ];
      await app.pump(tester, route: '/calls', brightness: brightness);
      app.calls.emit(
        const CallSnapshot(
          running: {
            'c2': Call(
              id: 'call-2',
              conversationId: 'c2',
              conversationName: 'Team',
              route: CallRoute.mediaServer,
              video: true,
              recorded: true,
              startedBy: _azad,
              participants: [
                _azad,
                Person(userId: 'user-3', name: 'Dilan'),
              ],
            ),
          },
        ),
      );
      await app.settle(tester);

      expect(find.textContaining('Missed call'), findsOneWidget);
      expect(find.textContaining('This call is recorded'), findsOneWidget);
      expect(find.textContaining('2 participants'), findsOneWidget);
      await expectAccessible(tester);
      await app.settle(tester);

      await tester.tap(find.text('Join'));
      await tester.tap(find.byTooltip('Call Azad again'));
      expect(
        app.calls.calls,
        containsAllInOrder(['join call-2', 'call c1 false']),
      );
    });
  }

  testWidgets('a conversation says how many are in its running call', (
    tester,
  ) async {
    final app = TestApp(SignedIn(testMe()));
    app.chat.current = testChats();
    await app.pump(tester, route: '/chats/c2');
    app.calls.emit(
      const CallSnapshot(
        running: {
          'c2': Call(
            id: 'call-2',
            conversationId: 'c2',
            conversationName: 'Team',
            route: CallRoute.mediaServer,
            video: false,
            recorded: false,
            startedBy: _azad,
            participants: [_azad],
          ),
        },
      ),
    );
    await app.settle(tester);

    expect(find.text('Call in progress · 1 participant'), findsOneWidget);
  });

  testWidgets('a tapped notification opens its conversation', (tester) async {
    final app = TestApp(SignedIn(testMe()));
    await app.pump(tester, route: '/chats');

    app.notifications.tap((organizationId: 'org-1', conversationId: 'c9'));
    await app.settle(tester);

    expect(app.path, '/chats/c9');
  });

  testWidgets('the phone\'s call screen reaches the calls', (tester) async {
    final app = TestApp(SignedIn(testMe()));
    await app.pump(tester, route: '/chats');

    app.system
      ..tap('call-1', accept: true)
      ..tap('call-2', accept: false);

    expect(
      app.calls.calls,
      containsAllInOrder(['answer call-1', 'decline call-2']),
    );
  });

  for (final brightness in Brightness.values) {
    testWidgets('asks once for notifications (${brightness.name})', (
      tester,
    ) async {
      final app = TestApp(SignedIn(testMe()));
      await app.pump(tester, route: '/chats', brightness: brightness);
      app.notifications.set(PushStatus.ask);
      await app.settle(tester);

      await expectAccessible(tester);
      await app.settle(tester);
      await tester.tap(find.text('Turn on'));
      await app.settle(tester);

      expect(app.notifications.calls, contains('enable'));
      expect(find.text('Turn on'), findsNothing);
    });
  }

  testWidgets('the settings switch notifications off', (tester) async {
    final app = TestApp(SignedIn(testMe()));
    await app.pump(tester, route: '/settings');
    app.notifications.set(PushStatus.on);
    await app.settle(tester);

    await tester.tap(find.byType(SwitchListTile));
    await app.settle(tester);

    expect(app.notifications.calls, contains('disable'));
  });
}
