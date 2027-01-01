import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/data/repositories/calls/call_history_repository_remote.dart';
import 'package:mobile/data/repositories/organization/organization_repository_remote.dart';
import 'package:mobile/data/repositories/session/session_repository_remote.dart';
import 'package:mobile/data/services/account_api.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:mobile/domain/models/session.dart';

import '../../testing/fakes/api_adapter.dart';
import '../../testing/fakes/chat_store_fake.dart';
import '../../testing/fakes/live_connection_fake.dart';
import '../../testing/fakes/session_store_fake.dart';

const _pastCalls = Answer({
  'items': [
    {
      'id': 'm1',
      'endedAt': '2027-01-01T10:00:00.000Z',
      'startedBy': {'userId': 'user-2', 'name': 'Azad'},
      'call': {
        'callId': 'k1',
        'video': true,
        'outcome': 'MISSED',
        'durationSeconds': 0,
        'recorded': false,
      },
      'conversation': {
        'id': 'c1',
        'type': 'DIRECT',
        'otherMember': {'userId': 'user-2', 'name': 'Azad'},
      },
    },
  ],
  'nextCursor': 'next',
});

const _me = {
  'user': {
    'id': 'user-1',
    'email': 'sara@example.com',
    'name': 'Sara',
    'locale': 'en',
  },
  'superAdmin': false,
  'twoFactorEnabled': false,
  'activeOrganizationId': 'org-1',
  'organizations': [
    {'id': 'org-1', 'name': 'Org', 'slug': 'org', 'role': 'MEMBER'},
  ],
};

void main() {
  late ApiAdapter api;
  late SessionStoreFake store;
  late ApiClient client;
  late ChatStoreFake phone;
  late LiveConnectionFake live;

  setUp(() {
    api = ApiAdapter({
      'GET /api/auth/get-session': const Answer({
        'user': {'id': 'user-1', 'email': 'sara@example.com', 'name': 'Sara'},
      }),
      'GET /v1/me': const Answer(_me),
      'GET /v1/past-calls': _pastCalls,
    });
    store = SessionStoreFake()..token = 'signed.token';
    client = ApiClient(
      baseUrl: 'https://api.example.com',
      store: store,
      language: () => 'en',
      report: (_) {},
    );
    client.dio.httpClientAdapter = api;
    phone = ChatStoreFake();
    live = LiveConnectionFake();
  });

  tearDown(() => client.close());

  test('past calls: the request, the copy and what reloads them', () async {
    final history = CallHistoryRepositoryRemote(
      documentName: 'calls-org-1-user-1',
      calls: client.sdk.getCallsApi(),
      live: live,
      store: phone,
    );
    var changes = 0;
    history.changes.listen((_) => changes++);

    final page = await history.page(missedOnly: false);

    expect(api.requests.last.uri.queryParameters, {'limit': '20'});
    expect(page.nextCursor, 'next');
    expect(page.items.single.record.missed, isTrue);
    expect(page.items.single.title, 'Azad');
    expect((await history.kept()).single.id, 'm1');

    await history.page(missedOnly: true, cursor: 'next');
    expect(api.requests.last.uri.queryParameters, {
      'limit': '20',
      'cursor': 'next',
      'missed': 'true',
    });

    live
      ..emit('READY', const {})
      ..emit('CONVERSATION_REMOVED', {'conversationId': 'c1'})
      ..emit('MESSAGE_CREATED', {
        'message': {'call': <String, Object>{}},
      })
      ..emit('MESSAGE_CREATED', {'message': <String, Object>{}});
    expect(changes, 3);
    await history.dispose();
  });

  test('SECOND_STEP_REQUIRED leads to the setup and stays there', () async {
    final session = SessionRepositoryRemote(
      api: AccountApi(client.dio),
      profile: client.sdk.getProfileApi(),
      phone: phone,
      store: store,
      events: client.sessionEvents,
    );
    await session.restore();
    api.answers['GET /v1/past-calls'] = Answer.problem(
      403,
      'SECOND_STEP_REQUIRED',
    );

    await expectLater(
      client.sdk.getCallsApi().listPastCalls(),
      throwsA(anything),
    );
    await pumpEventQueue();

    expect(session.current, isA<SecondStepSetupNeeded>());
    final asked = api.calls.length;
    await session.restore();
    expect(api.calls.length, asked);

    await session.finishSecondStepSetup();
    expect(session.current, isA<SignedIn>());
    session.dispose();
  });

  test('a refusal of the replaced login says nothing', () async {
    final events = <SessionEvent>[];
    client.sessionEvents.listen(events.add);
    api.answers['GET /v1/me'] = Answer.problem(401, 'UNAUTHENTICATED');
    // The login is replaced while the request is on its way.
    client.dio.httpClientAdapter = _Replacing(api, store);

    await expectLater(client.sdk.getProfileApi().getMe(), throwsA(anything));

    expect(events, isEmpty);
  });

  for (final (isOwner, told) in [(true, true), (false, false)]) {
    test('the reminder before the end, owner: $isOwner', () async {
      api.answers['GET /v1/organization-settings'] = const Answer({
        'singleDevice': false,
        'maxUploadSizeBytes': 1000,
        'callsEnabled': true,
        'videoEnabled': true,
        'groupCallsEnabled': true,
        'screenSharingEnabled': true,
        'maxCallParticipants': 8,
        'recordingEnabled': false,
        'recordingRetentionDays': null,
        'groupCallsAvailable': true,
        'recordingAvailable': false,
        'secondStepRequired': false,
        'isReadOnly': false,
      });
      api.answers['GET /v1/subscription'] = const Answer({
        'plan': {'id': 'p1', 'name': 'Plan'},
        'paidBy': 'HAND',
        'access': 'REMINDER',
        'paidUntil': '2027-03-01T00:00:00.000Z',
        'readOnlyFrom': '2027-03-15T00:00:00.000Z',
        'isCancelled': false,
        'limits': {'members': null, 'storageBytes': null, 'recording': false},
        'usage': {'members': 1, 'storageBytes': 0, 'storageLevel': 'NORMAL'},
        'contact': <String, Object>{},
      });
      final organization = OrganizationRepositoryRemote(
        isOwner: isOwner,
        settings: client.sdk.getOrganizationSettingsApi(),
        subscriptions: client.sdk.getSubscriptionsApi(),
        live: live,
        events: client.sessionEvents,
      );

      await organization.load();

      expect(organization.current.isEnding, told);
      expect(api.calls.contains('GET /v1/subscription'), isOwner);
      await organization.dispose();
    });
  }
}

class _Replacing extends ApiAdapter {
  _Replacing(this.inner, this.store) : super(inner.answers);

  final ApiAdapter inner;
  final SessionStoreFake store;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) {
    store.token = 'new.token';
    return inner.fetch(options, requestStream, cancelFuture);
  }
}
