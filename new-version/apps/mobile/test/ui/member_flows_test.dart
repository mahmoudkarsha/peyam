import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/call.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/domain/models/me.dart';
import 'package:mobile/domain/models/organization_state.dart';
import 'package:mobile/domain/models/session.dart';

import '../../testing/accessibility.dart';
import '../../testing/app.dart';
import '../../testing/fakes/me.dart';

const _azad = Person(userId: 'user-2', name: 'Azad');
const _sara = Person(userId: 'user-1', name: 'Sara');

final _direct = Conversation(
  id: 'c1',
  type: ConversationType.direct,
  myRole: ConversationRole.member,
  memberCount: 2,
  lastNumber: 0,
  unreadCount: 0,
  lastActivityAt: DateTime(2027),
  otherMember: _azad,
);

PastCall _past(
  int number, {
  Person startedBy = _azad,
  bool missed = false,
  Person? other = _azad,
}) => PastCall(
  id: 'm$number',
  endedAt: DateTime(2027),
  startedBy: startedBy,
  record: CallRecord(
    video: false,
    missed: missed,
    duration: const Duration(seconds: 5),
    recorded: false,
  ),
  conversationId: 'c1',
  type: ConversationType.direct,
  otherMember: other,
);

TestApp _app([Session? session]) {
  final app = TestApp(session ?? SignedIn(testMe()));
  app.chat.current = ChatSnapshot(
    conversations: [_direct],
    isLoaded: true,
    isConnected: true,
  );
  return app;
}

Me _meWithout({bool hasSecondStep = false}) => Me(
  id: 'user-1',
  email: 'sara@example.com',
  name: 'Sara',
  activeOrganizationId: 'org-1',
  hasSecondStep: hasSecondStep,
  organizations: const [
    Organization(id: 'org-1', name: 'Strict', role: OrganizationRole.member),
    Organization(id: 'org-2', name: 'Easy', role: OrganizationRole.member),
  ],
);

void main() {
  testWidgets('past calls: pages, the filter, an erased account', (
    tester,
  ) async {
    final app = _app();
    app.history
      ..size = 2
      ..all = [
        _past(
          1,
          other: const Person(userId: 'user-3', name: ''),
        ),
        _past(2, missed: true),
        _past(3, startedBy: _sara, missed: true),
      ];
    await app.pump(tester, route: '/calls');

    // The end of the list was on the screen, so the second page came too.
    expect(app.history.calls, ['page false null', 'page false 2']);
    expect(find.text('Unknown user'), findsOneWidget);
    expect(find.text('Azad'), findsNWidgets(2));
    // Only a missed call of somebody else is red.
    final red = [
      for (final text in tester.widgetList<Text>(find.byType(Text)))
        if (text.style?.color != null && (text.data ?? '').contains(' · '))
          text.data,
    ];
    expect(red, hasLength(1));

    await tester.tap(find.text('Missed'));
    await app.settle(tester);
    expect(app.history.calls, contains('page true null'));
    expect(find.text('Unknown user'), findsNothing);

    app.history.all = [];
    app.history.change();
    await app.settle(tester);
    expect(find.text('No missed calls'), findsOneWidget);
    await expectAccessible(tester);
    await app.settle(tester);
  });

  for (final brightness in Brightness.values) {
    testWidgets('read-only: nothing to write or call (${brightness.name})', (
      tester,
    ) async {
      final app = _app();
      app.history.all = [_past(1)];
      await app.pump(tester, route: '/chats', brightness: brightness);
      app.organization.emit(const OrganizationState(isReadOnly: true));
      await app.settle(tester);

      expect(find.textContaining('The plan has ended'), findsOneWidget);
      expect(
        tester
            .widget<IconButton>(
              find.widgetWithIcon(IconButton, Icons.edit_square),
            )
            .onPressed,
        isNull,
      );
      await expectAccessible(tester);
      await app.settle(tester);

      app.go('/calls');
      await app.settle(tester);
      expect(
        tester
            .widget<IconButton>(find.widgetWithIcon(IconButton, Icons.call))
            .onPressed,
        isNull,
      );

      app.go('/chats/c1');
      await app.settle(tester);
      expect(find.textContaining('Not possible'), findsOneWidget);
      expect(find.byType(TextField), findsNothing);

      app.organization.emit(const OrganizationState());
      await app.settle(tester);
      expect(find.byType(TextField), findsOneWidget);
    });
  }

  testWidgets('owners are told before the end', (tester) async {
    final app = _app();
    await app.pump(tester, route: '/chats');
    app.organization.emit(
      OrganizationState(
        paidUntil: DateTime(2027, 3, 1),
        readOnlyFrom: DateTime(2027, 3, 15),
      ),
    );
    await app.settle(tester);

    expect(find.textContaining('The paid time ended on'), findsOneWidget);
    await expectAccessible(tester);
  });

  for (final brightness in Brightness.values) {
    testWidgets('setting up a required second step (${brightness.name})', (
      tester,
    ) async {
      final app = _app(SecondStepSetupNeeded(_meWithout()));
      await app.pump(tester, route: '/chats', brightness: brightness);

      // Nothing else opens.
      expect(app.path, '/second-step');
      expect(find.text('Work in Easy'), findsOneWidget);
      await expectAccessible(tester);
      await app.settle(tester);

      await tester.enterText(find.byType(TextField), 'long-password');
      await tester.tap(find.text('Turn on'));
      await app.settle(tester);
      expect(find.text('ABCD2345EFGH6789'), findsOneWidget);
      await expectAccessible(tester);
      await app.settle(tester);

      await tester.enterText(find.byType(TextField), '123 456');
      await tester.ensureVisible(find.text('Confirm'));
      await app.settle(tester);
      await tester.tap(find.text('Confirm'));
      await app.settle(tester);
      expect(app.account.calls, [
        'startSecondStep long-password',
        'confirm 123456',
      ]);
      expect(find.textContaining('aaaaa-11111'), findsOneWidget);
      expect(app.session.calls, isNot(contains('finishSecondStep')));
      await expectAccessible(tester);
      await app.settle(tester);

      await tester.ensureVisible(find.text('I saved them'));
      await app.settle(tester);
      await tester.tap(find.text('I saved them'));
      await app.settle(tester);
      expect(app.session.calls, contains('finishSecondStep'));
    });
  }

  testWidgets('a login without the second step: sign in again', (tester) async {
    final app = _app(SecondStepSetupNeeded(_meWithout(hasSecondStep: true)));
    await app.pump(tester, route: '/settings');

    expect(app.path, '/second-step');
    expect(find.byType(TextField), findsNothing);
    await tester.tap(find.text('Sign in again'));
    await app.settle(tester);
    expect(app.session.calls, contains('signOut'));
  });

  testWidgets('switching the second step off in the settings', (tester) async {
    final app = _app(SignedIn(_meWithout(hasSecondStep: true)));
    await app.pump(tester, route: '/settings/second-step');
    await expectAccessible(tester);
    await app.settle(tester);

    await tester.tap(find.text('Turn off'));
    await app.settle(tester);
    await tester.enterText(find.byType(TextField), 'long-password');
    await tester.tap(find.widgetWithText(FilledButton, 'Turn off'));
    await app.settle(tester);

    expect(app.account.calls, contains('disable long-password'));
    expect(app.session.calls, contains('finishSecondStep'));
  });

  testWidgets('exporting a conversation', (tester) async {
    final app = _app();
    await app.pump(tester, route: '/chats/c1/info');

    await tester.tap(find.text('Export chat'));
    await app.settle(tester);

    expect(app.conversations.calls, contains('export c1'));
    expect(app.media.savedText, '{"messages": []}');
  });
}
