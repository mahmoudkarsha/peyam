import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/session.dart';
import 'package:mobile/routing/push_background.dart';

import '../../testing/app.dart';
import '../../testing/chats.dart';
import '../../testing/fakes/me.dart';
import '../../testing/fakes/system_calls_fake.dart';

void main() {
  Future<TestApp> open(WidgetTester tester) async {
    final app = TestApp(SignedIn(testMe(organizations: 2)))
      ..chat.current = testChats();
    await app.pump(tester, route: '/chats');
    return app;
  }

  testWidgets('a wide window has a rail that leads to the parts', (
    tester,
  ) async {
    final app = await open(tester);

    tester.view.physicalSize = const Size(1200, 800);
    await app.settle(tester);
    expect(find.byType(NavigationBar), findsNothing);
    await tester.tap(
      find.descendant(
        of: find.byType(NavigationRail),
        matching: find.text('Contacts'),
      ),
    );
    await app.settle(tester);

    expect(app.path, '/contacts');
  });

  testWidgets('the phone call screen answers and declines', (tester) async {
    final app = await open(tester);

    app.system
      ..tap('call-1', accept: true)
      ..tap('call-2', accept: false);
    app.notifications.arrive('CALL_RINGING');
    await app.settle(tester);

    expect(
      app.calls.calls,
      containsAll(['answer call-1', 'decline call-2', 'refresh']),
    );
  });

  testWidgets('a tapped notification opens its conversation', (tester) async {
    final app = await open(tester);

    app.notifications.tap((organizationId: 'org-9', conversationId: 'c1'));
    await app.settle(tester);
    expect(app.path, '/chats');

    app.notifications.tap((organizationId: 'org-2', conversationId: 'c1'));
    await app.settle(tester);

    expect(app.session.calls, contains('choose org-2'));
    expect(app.path, '/chats/c1');
  });

  testWidgets('going to the back and coming again is passed on', (
    tester,
  ) async {
    final app = await open(tester);

    for (final state in [
      AppLifecycleState.inactive,
      AppLifecycleState.hidden,
      AppLifecycleState.paused,
      AppLifecycleState.hidden,
      AppLifecycleState.inactive,
      AppLifecycleState.resumed,
    ]) {
      tester.binding.handleAppLifecycleStateChanged(state);
    }
    await app.settle(tester);

    expect(app.chat.calls, containsAllInOrder(['pause', 'resume']));
    expect(app.calls.calls, containsAllInOrder(['inFront false', 'refresh']));
  });

  testWidgets('a connection ended by the API is asked about', (tester) async {
    final app = await open(tester);

    app.live.end('SIGNED_OUT_ELSEWHERE');
    await app.settle(tester);

    expect(
      app.session.calls,
      containsAll(['endedBecause SIGNED_OUT_ELSEWHERE', 'restore']),
    );
  });

  test('a push rings and stops ringing while the app is closed', () async {
    final system = SystemCallsFake();

    await showPush({
      'type': 'CALL_RINGING',
      'callId': 'call-1',
      'callerName': 'Aram',
      'video': '1',
      'recorded': 'false',
    }, system);
    await showPush({'type': 'CALL_ENDED', 'callId': 'call-1'}, system);
    await showPush({'type': 'CALL_ENDED'}, system);

    expect(system.calls, ['ring call-1 Aram true false', 'end call-1']);
  });

  test('the phone shows calls in the language of the app', () {
    expect(callTextsOf(const Locale('en')).decline, 'Decline');
    expect(callTextsOf(const Locale('tr')).decline, isNot('Decline'));
  });
}
