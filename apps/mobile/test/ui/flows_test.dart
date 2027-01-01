import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/session.dart';

import '../../testing/app.dart';
import '../../testing/fakes/api_error.dart';
import '../../testing/fakes/me.dart';

Future<void> type(WidgetTester tester, String label, String text) =>
    tester.enterText(find.widgetWithText(TextField, label), text);

Future<void> tap(WidgetTester tester, TestApp app, String text) async {
  // A button, when the same words are also a title.
  final button = find.widgetWithText(FilledButton, text);
  final target = button.evaluate().isEmpty ? find.text(text).last : button;
  await tester.ensureVisible(target);
  await tester.pump();
  await tester.tap(target);
  await app.settle(tester);
}

final failure = testApiError(401, 'INVALID_EMAIL_OR_PASSWORD');

void main() {
  testWidgets('signing in, and the refusal', (tester) async {
    final app = TestApp();
    await app.pump(tester, route: '/sign-in');
    app.session.failure = failure;

    await type(tester, 'Email', 'sara@example.com');
    await type(tester, 'Password', 'wrong');
    await tap(tester, app, 'Sign in');

    expect(app.session.calls, ['signIn sara@example.com wrong']);
    expect(find.textContaining('password', findRichText: true), findsWidgets);
  });

  testWidgets('after sign-in the chats open', (tester) async {
    final app = TestApp();
    await app.pump(tester, route: '/sign-in');

    app.session.emit(SignedIn(testMe()));
    await app.settle(tester);

    expect(app.path, '/chats');
  });

  testWidgets('the links of the sign-in lead to their pages', (tester) async {
    for (final (text, path) in [
      ('Forgot your password?', '/sign-in/forgot'),
      ('New here? Create an account', '/sign-up'),
    ]) {
      final app = TestApp();
      await app.pump(tester, route: '/sign-in');

      await tap(tester, app, text);

      expect(app.path, path);
      await tester.pumpWidget(const SizedBox());
    }
  });

  testWidgets('the second step with a recovery code', (tester) async {
    final app = TestApp(const SecondStepNeeded());
    await app.pump(tester);

    await tap(tester, app, 'Use a recovery code instead');
    await type(tester, 'Recovery code', 'abc-def');
    await tap(tester, app, 'Confirm');

    expect(app.session.calls, ['verify abc-def recovery']);
  });

  testWidgets('a forgotten password is asked for', (tester) async {
    final app = TestApp();
    await app.pump(tester, route: '/sign-in/forgot');

    await type(tester, 'Email', 'sara@example.com');
    await tester.testTextInput.receiveAction(TextInputAction.done);
    await app.settle(tester);
    await tap(tester, app, 'Back to sign in');

    expect(app.registration.calls, ['forgot sara@example.com']);
    expect(app.path, '/sign-in');
  });

  testWidgets('a new password needs twelve characters twice', (tester) async {
    final app = TestApp();
    await app.pump(tester, route: '/reset-password?token=abc');

    await type(tester, 'New password', 'short');
    await type(tester, 'Confirm password', 'other');
    await tap(tester, app, 'Save password');
    expect(app.registration.calls, isEmpty);

    await type(tester, 'New password', 'long-enough-password');
    await type(tester, 'Confirm password', 'long-enough-password');
    await tap(tester, app, 'Save password');

    expect(app.registration.calls, ['reset abc']);
  });

  testWidgets('a temporary password is replaced', (tester) async {
    final app = TestApp(const NewPasswordNeeded());
    await app.pump(tester);

    await type(tester, 'Temporary password', 'temporary');
    await type(tester, 'New password', 'long-enough-password');
    await type(tester, 'Confirm password', 'long-enough-password');
    await tap(tester, app, 'Save password');

    expect(app.session.calls, ['replace temporary long-enough-password']);
  });

  testWidgets('creating an account', (tester) async {
    final app = TestApp();
    await app.pump(tester, route: '/sign-up');

    await type(tester, 'Your name', 'Sara');
    await type(tester, 'Email', 'sara@example.com');
    await type(tester, 'New password', 'long-enough-password');
    await type(tester, 'Confirm password', 'long-enough-password');
    await tap(tester, app, 'Create account');

    expect(app.registration.calls.last, 'signUp Sara sara@example.com en null');
    expect(find.textContaining('confirm your address'), findsOneWidget);
  });

  testWidgets('a pasted invitation link opens it', (tester) async {
    final app = TestApp();
    await app.pump(tester, route: '/invite');

    await tester.enterText(find.byType(TextField), 'nonsense');
    await tap(tester, app, 'Continue');
    expect(app.path, '/invite');

    await tester.enterText(
      find.byType(TextField),
      'https://chat.example.com/invite/abcdefghijklmnopqrstuvwx',
    );
    await tap(tester, app, 'Continue');

    expect(app.path, '/invite/abcdefghijklmnopqrstuvwx');
  });

  testWidgets('a new person joins by invitation', (tester) async {
    final app = TestApp();
    await app.pump(tester, route: '/invite/abc');

    await type(tester, 'Your name', 'Sara');
    await type(tester, 'New password', 'long-enough-password');
    await type(tester, 'Confirm password', 'long-enough-password');
    await tap(tester, app, 'Create account and join');

    expect(app.registration.calls, contains('register abc Sara'));
    expect(app.session.calls, ['signIn sara@example.com long-enough-password']);
  });

  testWidgets('somebody with an account signs in first', (tester) async {
    final app = TestApp()..registration.hasAccount = true;
    await app.pump(tester, route: '/invite/abc');

    await tap(tester, app, 'Sign in');
    expect(app.path, '/sign-in');

    app.session.emit(SignedIn(testMe()));
    await app.settle(tester);
    expect(app.path, '/invite/abc');

    await tap(tester, app, 'Accept invitation');
    expect(app.registration.calls, contains('accept abc'));
    expect(app.path, '/chats');
  });

  testWidgets('a broken invitation can be closed', (tester) async {
    final app = TestApp(SignedIn(testMe()))
      ..registration.pendingInvitation = 'abc'
      ..registration.failure = testApiError(404, 'INVITE_NOT_FOUND');
    await app.pump(tester);
    expect(app.path, '/invite/abc');
    expect(app.registration.pendingInvitation, isNull);

    await tester.tap(find.byTooltip('Close'));
    await app.settle(tester);

    expect(app.path, '/chats');
  });

  testWidgets('one of several organizations is chosen', (tester) async {
    final app = TestApp(SignedIn(testMe(organizations: 2, isChosen: false)));
    await app.pump(tester);

    await tap(tester, app, 'Organization 2');

    expect(app.session.calls, ['choose org-2']);
  });

  testWidgets('one organization shows no switcher', (tester) async {
    final app = TestApp(SignedIn(testMe()));
    await app.pump(tester, route: '/settings');

    expect(find.text('Switch organization'), findsNothing);
    app.session.emit(SignedIn(testMe(organizations: 2)));
    await app.settle(tester);
    expect(find.text('Switch organization'), findsOneWidget);
  });

  testWidgets('language, theme and sign-out in the settings', (tester) async {
    final app = TestApp(SignedIn(testMe()));
    await app.pump(tester, route: '/settings');

    await tap(tester, app, 'Theme');
    await tap(tester, app, 'Dark');
    await tap(tester, app, 'Language');
    await tap(tester, app, 'Türkçe');
    expect(app.account.calls, ['language tr']);

    await tap(tester, app, 'Çıkış yap');
    await tap(tester, app, 'İptal');
    expect(app.session.calls, isEmpty);
    await tap(tester, app, 'Çıkış yap');
    await tap(tester, app, 'Çıkış yap');
    expect(app.session.calls, ['signOut']);
  });

  testWidgets('the account is saved', (tester) async {
    final app = TestApp(SignedIn(testMe()));
    await app.pump(tester, route: '/settings/account');

    await type(tester, 'Bio (optional)', 'New bio');
    await tap(tester, app, 'Save');

    expect(app.account.calls, ['profile', 'describe New bio']);
  });

  testWidgets('other logins are ended', (tester) async {
    final app = TestApp(SignedIn(testMe()));
    await app.pump(tester, route: '/settings/logins');

    await tester.tap(find.byTooltip('Sign out this login'));
    await app.settle(tester);
    await tap(tester, app, 'Sign out everywhere else');
    app.account.failure = failure;
    await tester.tap(find.byTooltip('Sign out this login'));
    await app.settle(tester);

    expect(app.account.calls, containsAll(['end other', 'endOthers']));
    expect(find.byType(SnackBar), findsOneWidget);
  });
}
