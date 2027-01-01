import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/domain/models/notice.dart';
import 'package:mobile/domain/models/session.dart';

import '../../testing/app.dart';
import '../../testing/chats.dart';
import '../../testing/fakes/me.dart';

void main() {
  TestApp chats() => TestApp(SignedIn(testMe()))..chat.current = testChats();

  testWidgets('the list shows unread counts and is searched by name', (
    tester,
  ) async {
    final app = chats();
    await app.pump(tester, route: '/chats');

    expect(find.text('Aram Qadir'), findsOneWidget);
    expect(find.text('99+'), findsOneWidget);

    await tester.enterText(find.byType(TextField), 'aram');
    await tester.pump();

    expect(find.text('99+'), findsNothing);
    expect(find.text('Aram Qadir'), findsOneWidget);
  });

  testWidgets('a text is sent, and the person is seen to write', (
    tester,
  ) async {
    final app = chats();
    await app.pump(tester, route: '/chats/c1');

    await tester.enterText(find.byType(TextField), 'Rojbaş');
    await tester.pump();
    await tester.tap(find.byTooltip('Send'));
    await app.settle(tester);

    expect(app.chat.calls, contains('typing c1 true'));
    expect(app.chat.calls, contains('send c1 text Rojbaş null'));
  });

  testWidgets('a long press answers with a quote', (tester) async {
    final app = chats();
    await app.pump(tester, route: '/chats/c1');

    await tester.ensureVisible(find.text('مرحبا'));
    await app.settle(tester);
    await tester.longPress(find.text('مرحبا'));
    await app.settle(tester);
    await tester.tap(find.text('Reply'));
    await app.settle(tester);
    await tester.enterText(find.byType(TextField), 'Yes');
    await tester.pump();
    await tester.tap(find.byTooltip('Send'));
    await app.settle(tester);

    expect(app.chat.calls, contains('send c1 text Yes c1-m2'));
  });

  testWidgets('a refused microphone is said, and writing goes on', (
    tester,
  ) async {
    final app = chats()..voice.isRefused = true;
    await app.pump(tester, route: '/chats/c1');

    await tester.tap(find.byKey(const ValueKey('record')));
    await app.settle(tester);

    expect(find.textContaining('Without the microphone'), findsOneWidget);
    expect(find.byType(TextField), findsOneWidget);
  });

  testWidgets('a voice message is recorded and sent', (tester) async {
    final app = chats();
    await app.pump(tester, route: '/chats/c1');

    await tester.tap(find.byKey(const ValueKey('record')));
    await app.settle(tester);
    await tester.tap(find.byTooltip('Send'));
    await app.settle(tester);

    expect(app.voice.calls, containsAllInOrder(['record', 'stop']));
    expect(app.chat.calls, contains('send c1 voice voice.m4a null'));
  });

  testWidgets('the notice covers the app until it is confirmed', (
    tester,
  ) async {
    final app = chats()
      ..notices.waiting = RecordingNotice(
        recordingEnabled: true,
        changedAt: DateTime(2026),
      );
    await app.pump(tester, route: '/chats');

    expect(find.text('Calls are now recorded'), findsOneWidget);
    expect(find.bySemanticsLabel('New conversation'), findsNothing);

    await tester.tap(find.text('I understand'));
    await app.settle(tester);

    expect(app.notices.calls, ['confirm']);
    expect(find.text('Calls are now recorded'), findsNothing);
  });

  testWidgets('a person is added by handle and opened', (tester) async {
    final app = chats()..conversations.handles['aram'] = aram;
    await app.pump(tester, route: '/contacts');

    await tester.enterText(find.byType(TextField), '@aram');
    await tester.testTextInput.receiveAction(TextInputAction.search);
    await app.settle(tester);
    await tester.tap(find.text('Aram Qadir'));
    await app.settle(tester);

    expect(app.conversations.calls, contains('contact user-2'));
    expect(app.path, '/chats/c1');
  });

  testWidgets('a group is made from contacts', (tester) async {
    final app = chats()..conversations.saved.add(aram);
    await app.pump(tester, route: '/chats/new-group');

    await tester.enterText(find.widgetWithText(TextField, 'Name'), 'Friends');
    await tester.tap(find.text('Aram Qadir'));
    await tester.pump();
    await tester.tap(find.text('Create'));
    await app.settle(tester);

    expect(app.conversations.calls, contains('create group Friends user-2'));
  });

  testWidgets('a poke is said on any screen', (tester) async {
    final app = chats();
    await app.pump(tester, route: '/chats');

    app.chat.notify(const Poked('c1', aram));
    await tester.pump();

    expect(find.text('Aram Qadir poked you'), findsOneWidget);
  });

  testWidgets('the logout deletes what is on the phone', (tester) async {
    final app = chats();
    app.phone.documents['org-1-user-1'] = {};
    await app.pump(tester, route: '/chats');

    app.session.emit(const SignedOut());
    await app.settle(tester);

    expect(app.phone.documents, isEmpty);
    expect(find.text('Aram Qadir'), findsNothing);
  });
}
