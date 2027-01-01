import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/session.dart';

import '../../testing/app.dart';
import '../../testing/chats.dart';
import '../../testing/fakes/me.dart';

void main() {
  const record = ValueKey('record');

  Future<TestApp> open(WidgetTester tester) async {
    final app = TestApp(SignedIn(testMe()))..chat.current = testChats();
    await app.pump(tester, route: '/chats/c1');
    return app;
  }

  Future<TestGesture> hold(WidgetTester tester, TestApp app) async {
    final finger = await tester.startGesture(
      tester.getCenter(find.byKey(record)),
    );
    await tester.pump(const Duration(seconds: 1));
    await app.settle(tester);
    return finger;
  }

  Future<void> tap(WidgetTester tester, TestApp app, String tooltip) async {
    await tester.tap(find.byTooltip(tooltip));
    await app.settle(tester);
  }

  testWidgets('holding records, and lifting the finger sends', (tester) async {
    final app = await open(tester);

    final finger = await hold(tester, app);
    expect(find.text('Slide to cancel'), findsOneWidget);
    await finger.up();
    await app.settle(tester);

    expect(app.voice.calls, containsAllInOrder(['record', 'stop']));
    expect(app.chat.calls, contains('send c1 voice voice.m4a null'));
  });

  testWidgets('sliding to the start throws the recording away', (tester) async {
    final app = await open(tester);

    final finger = await hold(tester, app);
    await finger.moveBy(const Offset(-150, 0));
    await app.settle(tester);
    await finger.up();
    await app.settle(tester);

    expect(app.voice.calls, contains('cancel'));
    expect(app.chat.calls.where((c) => c.startsWith('send')), isEmpty);
    expect(find.byType(TextField), findsOneWidget);
  });

  testWidgets('sliding up goes on hands-free, with pause and review', (
    tester,
  ) async {
    final app = await open(tester);

    final finger = await hold(tester, app);
    await finger.moveBy(const Offset(0, -100));
    await app.settle(tester);
    await finger.up();
    await app.settle(tester);
    expect(find.text('Slide to cancel'), findsNothing);

    await tap(tester, app, 'Pause recording');
    await tap(tester, app, 'Resume recording');
    await tap(tester, app, 'Stop and review');
    expect(app.voice.calls, containsAllInOrder(['pause', 'resume', 'stop']));
    expect(app.chat.calls.where((c) => c.startsWith('send')), isEmpty);

    await tap(tester, app, 'Send');
    expect(app.chat.calls, contains('send c1 voice voice.m4a null'));
  });

  testWidgets('a reviewed recording can be deleted', (tester) async {
    final app = await open(tester);

    await tester.tap(find.byKey(record));
    await app.settle(tester);
    await tap(tester, app, 'Stop and review');
    await tap(tester, app, 'Delete recording');

    expect(app.voice.calls, contains('delete'));
    expect(find.byType(TextField), findsOneWidget);
  });
}
