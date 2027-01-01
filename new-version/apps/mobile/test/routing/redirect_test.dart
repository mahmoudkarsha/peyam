import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/domain/models/session.dart';
import 'package:mobile/routing/redirect.dart';
import 'package:mobile/shared/links.dart';

import '../../testing/fakes/me.dart';

void main() {
  String? to(Session session, String address, {String? pending}) =>
      redirectFor(session, Uri.parse(address), pendingInvitation: pending);

  test('the link that opened the app waits for the login', () {
    final splash = to(const SessionLoading(), '/invite/abc')!;

    expect(splash, '/splash?from=%2Finvite%2Fabc');
    expect(to(const SessionLoading(), splash), isNull);
    expect(to(const SignedOut(), splash), '/invite/abc');
  });

  test('signed out, only the pages outside are open', () {
    expect(to(const SignedOut(), '/chats'), '/sign-in');
    expect(to(const SignedOut(), '/splash'), '/sign-in');
    for (final open in ['/sign-in', '/sign-up', '/reset-password', '/invite']) {
      expect(to(const SignedOut(), open), isNull);
    }
  });

  test('a step that is missing comes first', () {
    expect(to(const SecondStepNeeded(), '/chats'), '/sign-in/second-step');
    expect(to(const NewPasswordNeeded(), '/chats'), '/change-password');
    expect(
      to(SignedIn(testMe(organizations: 2, isChosen: false)), '/chats'),
      '/organizations',
    );
  });

  test('a required second step opens only its setup', () {
    final session = SecondStepSetupNeeded(testMe());
    for (final address in ['/chats', '/settings', '/invite/abc', '/sign-in']) {
      expect(to(session, address), '/second-step');
    }
    expect(to(session, '/second-step'), isNull);
    expect(to(SignedIn(testMe()), '/second-step'), '/chats');
  });

  test('signed in, the chooser is only for two or more', () {
    final one = SignedIn(testMe());
    expect(to(one, '/sign-in'), '/chats');
    expect(to(one, '/organizations'), '/chats');
    expect(to(one, '/settings'), isNull);
    expect(to(one, '/invite/abc'), isNull);
    expect(to(SignedIn(testMe(organizations: 2)), '/organizations'), isNull);
  });

  test('somebody who signed in for an invitation is led back', () {
    final one = SignedIn(testMe());
    expect(to(one, '/sign-in', pending: 'abc'), '/invite/abc');
    expect(to(one, '/invite/abc', pending: 'abc'), isNull);
  });

  test('links of the emails are understood', () {
    const token = 'abcdefghijklmnopqrstuvwx';
    const web = 'https://chat.example.com';
    expect(routeOfLink('$web/invite/$token'), '/invite/$token');
    expect(routeOfLink('$web/sign-up?invite=$token'), '/sign-up?invite=$token');
    expect(
      routeOfLink('$web/reset-password?token=$token'),
      '/reset-password?token=$token',
    );
    expect(
      routeOfLink('$web/api/auth/reset-password/$token?callbackURL=x'),
      '/reset-password?token=$token',
    );
    expect(routeOfLink('$web/other/$token'), isNull);
    expect(routeOfLink('$web/invite/short'), isNull);
    expect(routeOfLink('not a link'), isNull);
  });
}
