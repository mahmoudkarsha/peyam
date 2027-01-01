import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/data/repositories/account/account_repository_remote.dart';
import 'package:mobile/data/repositories/registration/registration_repository_remote.dart';
import 'package:mobile/data/services/account_api.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:mobile/domain/models/me.dart';

import '../../testing/fakes/api_adapter.dart';
import '../../testing/fakes/session_store_fake.dart';

void main() {
  late ApiAdapter api;
  late AccountRepositoryRemote account;
  late RegistrationRepositoryRemote registration;

  setUp(() {
    api = ApiAdapter();
    final client = ApiClient(
      baseUrl: 'https://api.example.com',
      store: SessionStoreFake('t'),
      language: () => 'en',
      report: (_) {},
      adapter: api,
    );
    addTearDown(client.close);
    final accountApi = AccountApi(client.dio);
    account = AccountRepositoryRemote(
      auth: AccountApi(client.dio),
      own: client.sdk.getProfileApi(),
      members: client.sdk.getMembersApi(),
      files: client.sdk.getFilesApi(),
      dio: client.dio,
    );
    registration = RegistrationRepositoryRemote(
      api: accountApi,
      registration: client.sdk.getRegistrationApi(),
      invitations: client.sdk.getOrganizationInvitationsApi(),
      webUrl: 'https://chat.example.com',
    );
  });

  const profile = Answer({
    'userId': 'user-1',
    'name': 'Sara',
    'handle': 'sara',
    'role': 'MEMBER',
    'bio': 'Hello',
    'online': true,
  });

  test('the profile comes from the generated client', () async {
    api.answers['GET /v1/me/member-profile'] = profile;
    api.answers['PATCH /v1/me/member-profile'] = profile;

    final result = await account.profile();
    await account.describe('Hi');

    expect(result.handle, 'sara');
    expect(result.bio, 'Hello');
    expect(api.requests.last.data, {'bio': 'Hi'});
  });

  test('name and language are a merge patch', () async {
    api.answers['PATCH /v1/me'] = const Answer({
      'user': {
        'id': 'user-1',
        'email': 'sara@example.com',
        'name': 'Sara B',
        'locale': 'ku',
      },
      'organizations': <Object>[],
      'superAdmin': false,
      'twoFactorEnabled': false,
    });

    await account.rename('Sara B');
    await account.setLanguage('ku');

    expect(jsonDecode(api.requests.first.data as String), {'name': 'Sara B'});
    expect(jsonDecode(api.requests.last.data as String), {'locale': 'ku'});
    expect(api.requests.last.contentType, 'application/merge-patch+json');
  });

  test('logins are listed and ended', () async {
    api.answers['GET /v1/me/sessions'] = const Answer({
      'items': [
        {
          'id': 's1',
          'current': true,
          'createdAt': '2026-12-31T10:00:00Z',
          'updatedAt': '2026-12-31T10:00:00Z',
          'userAgent': 'Browser',
        },
      ],
    });

    final logins = await account.logins();
    await account.signOutLogin('s2');
    await account.signOutOthers();

    expect(logins.single.isThisDevice, isTrue);
    expect(logins.single.device, 'Browser');
    expect(api.calls, [
      'GET /v1/me/sessions',
      'DELETE /v1/me/sessions/s2',
      'POST /v1/me/sessions/revoke-others',
    ]);
  });

  test('sign-up sends the invitation in a header', () async {
    api.answers['GET /v1/registration'] = const Answer({
      'registrationEnabled': false,
      'invitedEmail': 'sara@example.com',
    });

    final offer = await registration.offer('secret');
    await registration.signUp(
      name: 'Sara',
      email: 'sara@example.com',
      password: 'long-password',
      locale: 'ku',
      inviteToken: 'secret',
    );
    await registration.offer(null);

    expect(offer.isOpen, isFalse);
    expect(offer.invitedEmail, 'sara@example.com');
    expect(api.requests[0].uri.query, 'inviteToken=secret');
    expect(api.requests[1].headers['x-invite-token'], 'secret');
  });

  test('an invitation is read, accepted or signed up with', () async {
    api.answers['POST /v1/organization-invitations/inspect'] = const Answer({
      'organizationName': 'Rojava Press',
      'invitedByName': 'Aram',
      'email': 'sara@example.com',
      'role': 'ADMIN',
      'status': 'PENDING',
      'expiresAt': '2027-01-08T10:00:00Z',
      'accountExists': true,
    });
    const joined = Answer({'id': 'org-9', 'name': 'Rojava Press'});
    api.answers['POST /v1/organization-invitations/sign-up'] = joined;
    api.answers['POST /v1/organization-invitations/accept'] = joined;

    final invitation = await registration.invitation('abc');
    await registration.register('abc', 'Sara', 'long-password');
    await registration.accept('abc');

    expect(invitation.organizationName, 'Rojava Press');
    expect(invitation.role, OrganizationRole.admin);
    expect(invitation.hasAccount, isTrue);
    expect(invitation.isOpen, isTrue);
    expect(api.calls.skip(1), [
      'POST /v1/organization-invitations/sign-up',
      'POST /v1/organization-invitations/accept',
      'POST /api/auth/organization/set-active',
    ]);
    expect(api.requests.last.data, {'organizationId': 'org-9'});
    // The secret of the link is never part of an address.
    expect(api.requests.map((r) => '${r.uri}').join(), isNot(contains('abc')));
  });

  test('the reset link leads to the web app', () async {
    await registration.requestPasswordReset('sara@example.com');
    await registration.resetPassword('tok', 'long-password');

    expect(api.requests.first.data, {
      'email': 'sara@example.com',
      'redirectTo': 'https://chat.example.com/reset-password',
    });
    expect(api.requests.last.data, {
      'token': 'tok',
      'newPassword': 'long-password',
    });
  });
}
