import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/domain/models/session.dart';
import 'package:mobile/shared/files/attachment_source.dart';

import '../../testing/app.dart';
import '../../testing/chats.dart';
import '../../testing/fakes/api_error.dart';
import '../../testing/fakes/me.dart';

const _beritan = Person(userId: 'user-3', name: 'Beritan', handle: 'beritan');
const _photo = Attachment(
  path: 'p.jpg',
  name: 'p.jpg',
  contentType: 'image/jpeg',
  sizeBytes: 5,
);

Conversation _team({String? picture}) => Conversation(
  id: 'c2',
  type: ConversationType.group,
  name: 'Team',
  pictureFileId: picture,
  myRole: ConversationRole.admin,
  memberCount: 3,
  lastNumber: 1,
  unreadCount: 0,
  lastActivityAt: DateTime(2026),
);

void main() {
  Future<TestApp> open(
    WidgetTester tester,
    Conversation conversation, {
    String? route,
  }) async {
    final app = TestApp(SignedIn(testMe()))
      ..chat.current = ChatSnapshot(
        conversations: [conversation],
        isLoaded: true,
        isConnected: true,
      );
    app.conversations.people = const [
      ConversationMember(person: me, role: ConversationRole.admin),
      ConversationMember(person: aram, role: ConversationRole.member),
    ];
    await app.pump(tester, route: route ?? '/chats/${conversation.id}/info');
    return app;
  }

  Future<void> tap(WidgetTester tester, TestApp app, String text) async {
    await tester.ensureVisible(find.text(text).last);
    await app.settle(tester);
    await tester.tap(find.text(text).last);
    await app.settle(tester);
  }

  testWidgets('a group is renamed, unless nothing changed', (tester) async {
    final app = await open(tester, _team());

    await tap(tester, app, 'Rename');
    await tap(tester, app, 'Save');
    expect(
      app.conversations.calls.where((c) => c.startsWith('rename')),
      isEmpty,
    );

    await tap(tester, app, 'Rename');
    await tester.enterText(find.byType(TextField), ' Friends ');
    await tap(tester, app, 'Save');
    expect(app.conversations.calls, contains('rename Friends'));
  });

  testWidgets('a picture is chosen from the gallery or the camera', (
    tester,
  ) async {
    final app = await open(tester, _team(picture: 'f9'));
    app.media.chosen = const [_photo];

    await tap(tester, app, 'Change picture');
    await tap(tester, app, 'Photos and videos');
    await tap(tester, app, 'Change picture');
    await tap(tester, app, 'Camera');
    await tap(tester, app, 'Change picture');
    await tap(tester, app, 'Remove picture');

    expect(app.media.calls, ['pick gallery', 'pick camera']);
    expect(app.conversations.calls, contains('picture p.jpg'));
    expect(app.conversations.calls, contains('noPicture'));
  });

  testWidgets('a refused camera and a failed upload are said', (tester) async {
    final app = await open(tester, _team());
    app.media.failure = const PermissionRefused();

    await tap(tester, app, 'Change picture');
    await tap(tester, app, 'Camera');
    expect(find.textContaining("isn't allowed"), findsOneWidget);
    await tester.pump(const Duration(seconds: 5));
    await app.settle(tester);

    app.media.failure = testApiError();
    await tap(tester, app, 'Change picture');
    await tap(tester, app, 'Camera');
    expect(find.textContaining('Network error'), findsOneWidget);
  });

  testWidgets('a member is made admin, and removed after a question', (
    tester,
  ) async {
    final app = await open(tester, _team());
    final menu = find.byTooltip('Actions for Aram Qadir');

    await tester.tap(menu);
    await app.settle(tester);
    await tap(tester, app, 'Make admin');
    expect(app.conversations.calls, contains('role user-2 admin'));

    await tester.tap(menu);
    await app.settle(tester);
    await tap(tester, app, 'Remove');
    await tap(tester, app, 'Cancel');
    expect(app.conversations.calls, isNot(contains('removeMember user-2')));

    await tester.tap(menu);
    await app.settle(tester);
    await tap(tester, app, 'Remove');
    await tap(tester, app, 'Remove');
    expect(app.conversations.calls, contains('removeMember user-2'));
  });

  testWidgets('contacts who are not in the group are added', (tester) async {
    final app = await open(tester, _team());
    app.conversations.saved.addAll(const [aram, _beritan]);

    await tap(tester, app, 'Add members');
    expect(find.byType(CheckboxListTile), findsOneWidget);
    await tap(tester, app, 'Beritan');
    expect(find.text('1 selected'), findsOneWidget);
    await tap(tester, app, 'Add');

    expect(app.conversations.calls, contains('add user-3'));
    expect(find.byType(CheckboxListTile), findsNothing);
  });

  testWidgets('a handle that nobody has is said, a found one is chosen', (
    tester,
  ) async {
    final app = await open(tester, _team());
    app.conversations.handles['beritan'] = _beritan;
    await tap(tester, app, 'Add members');

    await tester.enterText(find.byType(TextField), '@nobody');
    await tester.tap(find.byTooltip('Add'));
    await app.settle(tester);
    expect(find.text('Nobody with this handle.'), findsOneWidget);

    await tester.enterText(find.byType(TextField), '@beritan');
    await tester.tap(find.byTooltip('Add'));
    await app.settle(tester);
    expect(find.text('Nobody with this handle.'), findsNothing);
    expect(find.text('1 selected'), findsOneWidget);

    app.conversations.failure = testApiError();
    await tester.enterText(find.byType(TextField), '@other');
    await tester.tap(find.byTooltip('Add'));
    await app.settle(tester);
    expect(find.textContaining('Network error'), findsOneWidget);
  });

  testWidgets('leaving asks first, then shows the chats', (tester) async {
    final app = await open(tester, _team());

    await tap(tester, app, 'Leave group');
    await tap(tester, app, 'Leave');

    expect(app.conversations.calls, contains('leave c2'));
    expect(app.path, '/chats');
  });

  testWidgets('deleting asks first, and a refusal keeps the page', (
    tester,
  ) async {
    final app = await open(tester, _team());
    app.conversations.failure = testApiError(403, 'FORBIDDEN');

    await tap(tester, app, 'Delete group');
    await tap(tester, app, 'Delete');
    expect(app.path, '/chats/c2/info');
    expect(find.byType(SnackBar), findsOneWidget);

    app.conversations.failure = null;
    await tap(tester, app, 'Delete group');
    await tap(tester, app, 'Delete');
    expect(app.path, '/chats');
  });

  testWidgets('the other one is saved as a contact and poked', (tester) async {
    final app = await open(tester, testDirect());

    await tap(tester, app, 'Add contact');
    expect(find.text('Added to contacts'), findsOneWidget);
    expect(find.text('Add contact'), findsNothing);
    await tester.pump(const Duration(seconds: 5));
    await app.settle(tester);
    await tap(tester, app, 'Poke');

    expect(app.conversations.calls, contains('contact user-2'));
    expect(app.chat.calls, contains('poke c1'));
    expect(find.text('Poke sent'), findsOneWidget);
  });

  testWidgets('the list starts a chat, a group or a channel', (tester) async {
    final app = await open(tester, testDirect(), route: '/chats');

    await tester.tap(find.byTooltip('New conversation'));
    await app.settle(tester);
    await tap(tester, app, 'New channel');
    expect(app.path, '/chats/new-group?type=channel');

    app.go('/chats');
    await app.settle(tester);
    await tester.tap(find.byTooltip('New conversation'));
    await app.settle(tester);
    await tap(tester, app, 'New chat');
    expect(app.path, '/contacts');
  });

  testWidgets('a list that failed is loaded again, and a lost line is said', (
    tester,
  ) async {
    final app = await open(tester, testDirect(), route: '/chats');

    app.chat.emit(const ChatSnapshot(loadFailed: true));
    await app.settle(tester);
    await tester.tap(find.text('Retry'));
    await app.settle(tester);
    expect(app.chat.calls, contains('refresh'));

    app.chat.emit(const ChatSnapshot(isLoaded: true));
    await app.settle(tester);
    expect(find.text('Connecting…'), findsOneWidget);
    expect(find.textContaining('No conversations yet'), findsOneWidget);
  });
}
