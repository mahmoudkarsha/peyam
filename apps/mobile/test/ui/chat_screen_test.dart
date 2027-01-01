import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/domain/models/organization_state.dart';
import 'package:mobile/domain/models/session.dart';

import '../../testing/app.dart';
import '../../testing/chats.dart';
import '../../testing/fakes/api_error.dart';
import '../../testing/fakes/me.dart';

ChatSnapshot _one(
  History history, {
  Conversation? conversation,
  Map<String, List<Person>> typing = const {},
  bool isConnected = true,
  Map<String, double> uploads = const {},
  List<Outgoing> outbox = const [],
}) => ChatSnapshot(
  conversations: [conversation ?? testDirect()],
  histories: {(conversation ?? testDirect()).id: history},
  typing: typing,
  uploads: uploads,
  outbox: outbox,
  isConnected: isConnected,
  isLoaded: true,
);

History _loaded(List<Message> messages) =>
    History(isLoaded: true, messages: messages);

Outgoing _out(String id, OutgoingState state, {MessageType? type}) => Outgoing(
  clientMessageId: id,
  conversationId: 'c1',
  type: type ?? MessageType.text,
  createdAt: DateTime(2026, 12, 31, 11),
  text: type == null ? 'Text $id' : null,
  state: state,
);

void main() {
  Future<TestApp> open(
    WidgetTester tester,
    ChatSnapshot chats, {
    String id = 'c1',
  }) async {
    final app = TestApp(SignedIn(testMe()))..chat.current = chats;
    await app.pump(tester, route: '/chats/$id');
    return app;
  }

  Future<void> choose(
    WidgetTester tester,
    TestApp app,
    String message,
    String action,
  ) async {
    await tester.longPress(find.text(message));
    await app.settle(tester);
    await tester.tap(find.text(action));
    await app.settle(tester);
  }

  testWidgets('a conversation that is gone says so', (tester) async {
    await open(tester, const ChatSnapshot(isLoaded: true), id: 'nope');

    expect(find.textContaining("doesn't exist"), findsOneWidget);
  });

  testWidgets('a history that failed is loaded again on request', (
    tester,
  ) async {
    final app = await open(tester, _one(const History(failed: true)));
    app.chat.calls.clear();

    await tester.tap(find.text('Retry'));
    await app.settle(tester);

    expect(app.chat.calls, contains('history c1'));
  });

  testWidgets('an empty conversation says that there are no messages', (
    tester,
  ) async {
    await open(tester, _one(_loaded(const [])));

    expect(find.text('No messages yet'), findsOneWidget);
  });

  testWidgets('the bar says who writes, or that it connects', (tester) async {
    final group = testGroup();
    final app = await open(
      tester,
      _one(
        _loaded(const []),
        conversation: group,
        typing: {
          'c2': [aram],
        },
      ),
      id: 'c2',
    );
    expect(find.text('Aram Qadir is typing…'), findsOneWidget);

    app.chat.emit(
      _one(_loaded(const []), conversation: group, isConnected: false),
    );
    await tester.pump();
    expect(find.text('Connecting…'), findsOneWidget);
  });

  testWidgets('a text is copied to the clipboard', (tester) async {
    final copied = <Object?>[];
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      SystemChannels.platform,
      (call) async {
        if (call.method == 'Clipboard.setData') copied.add(call.arguments);
        return null;
      },
    );
    final app = await open(tester, _one(_loaded([testMessage(1)])));

    await choose(tester, app, 'Silav', 'Copy text');

    expect(copied, [
      {'text': 'Silav'},
    ]);
    expect(find.text('Copied'), findsOneWidget);
  });

  testWidgets('an own text is changed and saved', (tester) async {
    final app = await open(
      tester,
      _one(_loaded([testMessage(1, sender: me, text: 'Old')])),
    );

    await choose(tester, app, 'Old', 'Edit');
    expect(find.textContaining('Editing message'), findsOneWidget);
    await tester.enterText(find.byType(TextField), 'New');
    await tester.pump();
    await tester.tap(find.byTooltip('Save'));
    await app.settle(tester);

    expect(app.chat.calls, contains('edit c1-m1 New'));
    expect(find.textContaining('Editing message'), findsNothing);
  });

  testWidgets('a change that is refused is said and stays to be sent', (
    tester,
  ) async {
    final app = await open(
      tester,
      _one(_loaded([testMessage(1, sender: me, text: 'Old')])),
    );

    await choose(tester, app, 'Old', 'Edit');
    app.chat.failure = testApiError();
    await tester.enterText(find.byType(TextField), 'New');
    await tester.pump();
    await tester.tap(find.byTooltip('Save'));
    await app.settle(tester);

    expect(find.textContaining('Network error'), findsOneWidget);
    expect(find.textContaining('Editing message'), findsOneWidget);

    // The message at the bottom leaves first.
    await tester.pump(const Duration(seconds: 5));
    await app.settle(tester);
    await tester.tap(find.byTooltip('Cancel'));
    await app.settle(tester);
    expect(find.textContaining('Editing message'), findsNothing);
  });

  testWidgets('deleting asks first, and a failure is said', (tester) async {
    final app = await open(
      tester,
      _one(_loaded([testMessage(1, sender: me, text: 'Old')])),
    );

    await choose(tester, app, 'Old', 'Delete');
    await tester.tap(find.text('Cancel'));
    await app.settle(tester);
    expect(app.chat.calls, isNot(contains('delete c1-m1')));

    app.chat.failure = testApiError(403, 'FORBIDDEN');
    await choose(tester, app, 'Old', 'Delete');
    await tester.tap(find.text('Delete'));
    await app.settle(tester);

    expect(app.chat.calls, contains('delete c1-m1'));
    expect(find.byType(SnackBar), findsOneWidget);
  });

  testWidgets('a swipe answers a message', (tester) async {
    final app = await open(tester, _one(_loaded([testMessage(1)])));

    await tester.drag(find.text('Silav'), const Offset(300, 0));
    await app.settle(tester);

    expect(find.textContaining('Replying to Aram Qadir'), findsOneWidget);
  });

  testWidgets('older messages are loaded, and the newest is jumped to', (
    tester,
  ) async {
    final messages = [
      for (var i = 1; i <= 40; i++) testMessage(i, text: 'Number $i'),
    ];
    final app = await open(
      tester,
      _one(History(isLoaded: true, hasMore: true, messages: messages)),
    );

    await tester.drag(find.byType(ListView), const Offset(0, 5000));
    await app.settle(tester);
    expect(app.chat.calls, contains('older c1'));
    await tester.tap(find.text('Load older messages'));
    await tester.tap(find.byTooltip('Jump to the newest message'));
    await app.settle(tester);

    expect(find.text('Number 40'), findsOneWidget);
    expect(find.byTooltip('Jump to the newest message'), findsNothing);
  });

  testWidgets('waiting messages say how far they are', (tester) async {
    final app = await open(
      tester,
      _one(
        _loaded(const []),
        outbox: [
          _out('w1', OutgoingState.checking),
          _out('w2', OutgoingState.sending, type: MessageType.like),
          _out('w3', OutgoingState.failed),
        ],
        uploads: const {'w2': 0.4},
      ),
    );

    expect(find.text('Being checked for viruses'), findsOneWidget);
    expect(find.text('40%'), findsOneWidget);
    await tester.tap(find.text('Retry'));
    await tester.tap(find.text('Cancel'));
    await app.settle(tester);

    expect(app.chat.calls, containsAll(['retry w3', 'discard w2']));
  });

  testWidgets('a like and a poke are sent', (tester) async {
    final app = await open(tester, _one(_loaded(const [])));

    await tester.tap(find.byTooltip('Send a like'));
    await tester.tap(find.byTooltip('Poke'));
    await app.settle(tester);

    expect(app.chat.calls, containsAll(['send c1 like null null', 'poke c1']));
    expect(find.text('Poke sent'), findsOneWidget);
  });

  testWidgets('emoji are written into the text', (tester) async {
    final app = await open(tester, _one(_loaded(const [])));

    await tester.tap(find.byTooltip('Emoji'));
    await app.settle(tester);
    await tester.tap(find.text('😀'));
    await tester.tap(find.text('😂'));
    await tester.pump();

    expect(find.widgetWithText(TextField, '😀😂'), findsOneWidget);
    await tester.tap(find.byType(TextField));
    await app.settle(tester);
    expect(find.byType(GridView), findsNothing);
  });

  testWidgets('chosen files are sent by their kind, too large ones not', (
    tester,
  ) async {
    final app = await open(tester, _one(_loaded(const [])));
    app.media
      ..limit = 100
      ..chosen = const [
        Attachment(
          path: 'a.png',
          name: 'a.png',
          contentType: 'image/png',
          sizeBytes: 5,
        ),
        Attachment(
          path: 'big.zip',
          name: 'big.zip',
          contentType: 'application/zip',
          sizeBytes: 500,
        ),
      ];

    await tester.tap(find.byTooltip('Attach files'));
    await app.settle(tester);
    await tester.tap(find.text('File'));
    await app.settle(tester);

    expect(app.media.calls, contains('pick files'));
    expect(app.chat.calls, contains('send c1 image a.png null'));
    expect(app.chat.calls.where((c) => c.contains('big.zip')), isEmpty);
    expect(find.textContaining('This file is too large'), findsOneWidget);
  });

  testWidgets('after the plan ended nothing can be written', (tester) async {
    final app = await open(tester, _one(_loaded([testMessage(1)])));

    app.organization.emit(const OrganizationState(isReadOnly: true));
    await app.settle(tester);

    expect(find.byType(TextField), findsNothing);
    expect(find.textContaining('read-only'), findsWidgets);
    await tester.longPress(find.text('Silav'));
    await app.settle(tester);
    expect(find.text('Reply'), findsNothing);
  });
}
