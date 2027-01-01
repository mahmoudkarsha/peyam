import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/domain/models/notice.dart';
import 'package:mobile/domain/models/registration.dart';
import 'package:mobile/domain/models/session.dart';

import '../../testing/accessibility.dart';
import '../../testing/app.dart';
import '../../testing/chats.dart';
import '../../testing/fakes/me.dart';

typedef Page = ({String name, String? route, TestApp Function() app});

/// Every page of the app, in the state that shows it.
final pages = <Page>[
  (name: 'splash', route: null, app: () => TestApp(const SessionLoading())),
  (
    name: 'splash without connection',
    route: null,
    app: () => TestApp(const SessionFailed(noConnection: true)),
  ),
  (name: 'sign in', route: '/sign-in', app: TestApp.new),
  (
    name: 'sign in after the login ended',
    route: '/sign-in',
    app: () => TestApp(const SignedOut(ended: true)),
  ),
  (
    name: 'second step',
    route: null,
    app: () => TestApp(const SecondStepNeeded()),
  ),
  (name: 'forgotten password', route: '/sign-in/forgot', app: TestApp.new),
  (name: 'new password', route: '/reset-password?token=abc', app: TestApp.new),
  (name: 'broken reset link', route: '/reset-password', app: TestApp.new),
  (name: 'sign up', route: '/sign-up', app: TestApp.new),
  (
    name: 'sign up closed',
    route: '/sign-up',
    app: () =>
        TestApp()..registration.signUpOffer = const SignUpOffer(isOpen: false),
  ),
  (
    name: 'sign up invited',
    route: '/sign-up?invite=abc',
    app: () => TestApp()
      ..registration.signUpOffer = const SignUpOffer(
        isOpen: false,
        invitedEmail: 'sara@example.com',
      ),
  ),
  (name: 'invitation link', route: '/invite', app: TestApp.new),
  (name: 'invitation', route: '/invite/abc', app: TestApp.new),
  (
    name: 'invitation with an account',
    route: '/invite/abc',
    app: () => TestApp()..registration.hasAccount = true,
  ),
  (
    name: 'invitation when signed in',
    route: '/invite/abc',
    app: () => TestApp(SignedIn(testMe())),
  ),
  (
    name: 'temporary password',
    route: null,
    app: () => TestApp(const NewPasswordNeeded()),
  ),
  (
    name: 'organization chooser',
    route: null,
    app: () => TestApp(SignedIn(testMe(organizations: 3, isChosen: false))),
  ),
  (
    name: 'no organization',
    route: null,
    app: () => TestApp(SignedIn(testMe(organizations: 0))),
  ),
  for (final route in [
    '/chats',
    '/contacts',
    '/calls',
    '/settings',
    '/settings/account',
    '/settings/logins',
    '/nowhere',
  ])
    (name: route, route: route, app: () => TestApp(SignedIn(testMe()))),
  for (final route in [
    '/chats',
    '/contacts',
    '/chats/c1',
    '/chats/c2',
    '/chats/c1/info',
    '/chats/c2/info',
    '/chats/new-group',
    '/chats/new-group?type=channel',
    '/chats/gone',
  ])
    (name: '$route with chats', route: route, app: _withChats),
  (
    name: 'a channel that the person only reads',
    route: '/chats/c2',
    app: () => _withChats()
      ..chat.current = ChatSnapshot(
        isLoaded: true,
        conversations: [
          testGroup(
            type: ConversationType.channel,
            role: ConversationRole.member,
          ),
        ],
        histories: const {'c2': History(isLoaded: true)},
      ),
  ),
  (
    name: 'recording notice',
    route: '/chats',
    app: () => _withChats()
      ..notices.waiting = RecordingNotice(
        recordingEnabled: true,
        changedAt: DateTime(2026),
      ),
  ),
];

TestApp _withChats() {
  final app = TestApp(SignedIn(testMe()));
  app.chat.current = testChats();
  app.conversations.saved.add(aram);
  app.conversations.people = const [
    ConversationMember(person: me, role: ConversationRole.admin),
    ConversationMember(person: aram, role: ConversationRole.member),
  ];
  return app;
}

void main() {
  for (final (:name, :route, :app) in pages) {
    for (final (brightness, language) in [
      (Brightness.light, 'en'),
      (Brightness.dark, 'ku'),
      (Brightness.light, 'ar'),
      (Brightness.dark, 'tr'),
    ]) {
      testWidgets('$name, ${brightness.name}, $language', (tester) async {
        final testApp = app();
        await testApp.pump(
          tester,
          route: route,
          brightness: brightness,
          language: language,
        );
        expect(tester.takeException(), isNull);
        final direction = Directionality.of(
          tester.element(find.byType(Navigator).first),
        );
        expect(
          direction,
          language == 'ar' ? TextDirection.rtl : TextDirection.ltr,
        );
      });
    }

    testWidgets('$name is accessible, also on a small phone', (tester) async {
      // The spinner of a loading page never comes to rest.
      if (name == 'splash') return;
      for (final brightness in Brightness.values) {
        final testApp = app();
        await testApp.pump(tester, route: route, brightness: brightness);
        tester.view.physicalSize = const Size(320, 568);
        await testApp.settle(tester);
        await expectAccessible(tester);
        await tester.pumpWidget(const SizedBox());
      }
    });
  }
}
