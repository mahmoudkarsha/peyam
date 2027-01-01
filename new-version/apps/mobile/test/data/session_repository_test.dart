import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/data/repositories/session/session_repository_remote.dart';
import 'package:mobile/data/services/account_api.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:mobile/domain/models/me.dart';
import 'package:mobile/domain/models/session.dart';
import 'package:mobile/shared/errors/api_error.dart';

import '../../testing/fakes/api_adapter.dart';
import '../../testing/fakes/chat_store_fake.dart';
import '../../testing/fakes/session_store_fake.dart';

const user = Answer({
  'user': {'id': 'user-1', 'email': 'sara@example.com', 'name': 'Sara'},
});

Answer me(int organizations, {String? active}) => Answer({
  'user': {
    'id': 'user-1',
    'email': 'sara@example.com',
    'name': 'Sara',
    'locale': 'en',
  },
  'superAdmin': false,
  'twoFactorEnabled': false,
  'activeOrganizationId': ?active,
  'organizations': [
    for (var i = 1; i <= organizations; i++)
      {'id': 'org-$i', 'name': 'Org $i', 'slug': 'org-$i', 'role': 'ADMIN'},
  ],
});

void main() {
  late ApiAdapter api;
  late SessionStoreFake store;
  late ApiClient client;
  late SessionRepositoryRemote repository;
  late List<ApiError> reported;
  late ChatStoreFake phone;

  setUp(() {
    api = ApiAdapter({
      'GET /api/auth/get-session': user,
      'GET /v1/me': me(1, active: 'org-1'),
    });
    store = SessionStoreFake();
    reported = [];
    client = ApiClient(
      baseUrl: 'https://api.example.com',
      store: store,
      language: () => 'ku',
      report: reported.add,
      adapter: api,
    );
    repository = SessionRepositoryRemote(
      api: AccountApi(client.dio),
      profile: client.sdk.getProfileApi(),
      phone: phone = ChatStoreFake(),
      store: store,
      events: client.sessionEvents,
    );
  });

  tearDown(() {
    repository.dispose();
    client.close();
  });

  const signedIn = Answer(
    {'token': 'unsigned'},
    200,
    {
      'set-auth-token': ['signed.token'],
    },
  );

  test('without a stored login nobody is signed in', () async {
    await repository.restore();

    expect(repository.current, isA<SignedOut>());
    expect(api.calls, isEmpty);
  });

  test(
    'sign-in keeps the token of the header and sends it from then',
    () async {
      api.answers['POST /api/auth/sign-in/email'] = signedIn;

      await repository.signIn('sara@example.com', 'long-password');

      expect(store.token, 'signed.token');
      final current = repository.current as SignedIn;
      expect(current.me.name, 'Sara');
      expect(current.me.activeOrganization!.role, OrganizationRole.admin);
      final request = api.requests.last;
      expect(request.headers['authorization'], 'Bearer signed.token');
      expect(request.headers['accept-language'], 'ku');
      expect(request.headers['origin'], 'https://api.example.com');
    },
  );

  test('with one organization it becomes the active one', () async {
    store.token = 'signed.token';
    api.answers['GET /v1/me'] = me(1);

    await repository.restore();

    expect(api.calls, contains('POST /api/auth/organization/set-active'));
  });

  test('with two organizations nothing is chosen for the person', () async {
    store.token = 'signed.token';
    api.answers['GET /v1/me'] = me(2);

    await repository.restore();

    expect((repository.current as SignedIn).me.canSwitch, isTrue);
    expect(api.calls, isNot(contains(contains('set-active'))));
  });

  test('choosing an organization loads the person again', () async {
    store.token = 'signed.token';

    await repository.chooseOrganization('org-2');

    expect(api.calls.first, 'POST /api/auth/organization/set-active');
    expect(repository.current, isA<SignedIn>());
  });

  test('the second step is sent with the cookie of the sign-in', () async {
    api.answers['POST /api/auth/sign-in/email'] = const Answer(
      {'twoFactorRedirect': true},
      200,
      {
        'set-cookie': [
          'better-auth.two_factor=abc; Path=/; HttpOnly',
          'other=1; Path=/',
        ],
      },
    );
    api.answers['POST /api/auth/two-factor/verify-backup-code'] = signedIn;

    await repository.signIn('sara@example.com', 'long-password');
    expect(repository.current, isA<SecondStepNeeded>());

    await repository.verifySecondStep('code', isRecovery: true);

    final verify = api.requests.firstWhere(
      (request) => request.path.contains('two-factor'),
    );
    expect(verify.headers['cookie'], 'better-auth.two_factor=abc');
    expect(repository.current, isA<SignedIn>());
  });

  test('a wrong password is thrown and nobody is signed in', () async {
    api.answers['POST /api/auth/sign-in/email'] = Answer.problem(
      401,
      'INVALID_EMAIL_OR_PASSWORD',
    );

    await expectLater(
      repository.signIn('sara@example.com', 'wrong'),
      throwsA(
        isA<ApiError>().having(
          (error) => error.rawCode,
          'rawCode',
          'INVALID_EMAIL_OR_PASSWORD',
        ),
      ),
    );
    expect(repository.current, isA<SessionLoading>());
    expect(reported, isEmpty);
  });

  test('a temporary password has to be replaced first', () async {
    store.token = 'signed.token';
    api.answers['GET /api/auth/get-session'] = const Answer({
      'user': {'mustChangePassword': true},
    });

    await repository.restore();
    expect(repository.current, isA<NewPasswordNeeded>());

    api.answers['GET /api/auth/get-session'] = user;
    await repository.replaceTemporaryPassword('old', 'new-long-password');
    expect(repository.current, isA<SignedIn>());
  });

  test('the API can ask for a new password on any call', () async {
    store.token = 'signed.token';
    api.answers['GET /v1/me'] = Answer.problem(403, 'PASSWORD_CHANGE_REQUIRED');

    await repository.restore();

    expect(repository.current, isA<NewPasswordNeeded>());
  });

  test('a login that is over is forgotten', () async {
    store.token = 'signed.token';
    api.answers['GET /v1/me'] = Answer.problem(401, 'UNAUTHENTICATED');

    await repository.restore();
    await pumpEventQueue();

    expect((repository.current as SignedOut).ended, isTrue);
    expect(store.token, isNull);
  });

  test('an empty session means the login is over', () async {
    store.token = 'signed.token';
    api.answers['GET /api/auth/get-session'] = const Answer();

    await repository.restore();

    expect((repository.current as SignedOut).ended, isTrue);
  });

  test('a failing API keeps the login and offers to try again', () async {
    store.token = 'signed.token';
    api.answers['GET /v1/me'] = Answer.problem(500, 'INTERNAL_ERROR');

    await repository.restore();

    expect((repository.current as SessionFailed).noConnection, isFalse);
    expect(store.token, 'signed.token');
    expect(reported, hasLength(1));
  });

  test('without a connection the person from last time is in', () async {
    store.token = 'signed.token';
    await repository.restore();
    final offline = SessionRepositoryRemote(
      api: AccountApi(client.dio),
      profile: client.sdk.getProfileApi(),
      phone: phone,
      store: store,
      events: client.sessionEvents,
    );
    addTearDown(offline.dispose);
    api.isOffline = true;

    await offline.restore();

    expect((offline.current as SignedIn).me.name, 'Sara');
    expect((offline.current as SignedIn).me.activeOrganizationId, 'org-1');

    // A failed reload keeps them.
    await offline.restore();
    expect(offline.current, isA<SignedIn>());
  });

  test('sign-out forgets the login even when the API fails', () async {
    store.token = 'signed.token';
    api.answers['POST /api/auth/sign-out'] = Answer.problem(
      500,
      'INTERNAL_ERROR',
    );
    final states = <Session>[];
    final subscription = repository.changes.listen(states.add);

    await repository.signOut();

    expect(store.token, isNull);
    expect(states.single, isA<SignedOut>());
    await subscription.cancel();
  });
}
