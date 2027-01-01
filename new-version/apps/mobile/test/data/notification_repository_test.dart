import 'dart:async';
import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/data/repositories/notifications/notification_repository_remote.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:mobile/data/services/push_messaging.dart';
import 'package:mobile/data/services/push_registration.dart';
import 'package:mobile/domain/models/push.dart';
import 'package:mobile/routing/push_background.dart';
import 'package:mobile/shared/settings/settings_store.dart';
import 'package:sdk_api/sdk_api.dart' show PhonePlatform;
import 'package:shared_preferences/shared_preferences.dart';

import '../../testing/app.dart';
import '../../testing/fakes/api_adapter.dart';
import '../../testing/fakes/session_store_fake.dart';
import '../../testing/fakes/system_calls_fake.dart';

class _Messaging implements PushMessaging {
  bool available = true;
  bool allowed = true;
  String? current = 'token-of-this-phone';
  final tokens = StreamController<String>.broadcast(sync: true);
  final taps = StreamController<PushData>.broadcast(sync: true);
  final calls = <String>[];

  @override
  Future<bool> get isAvailable async => available;

  @override
  Future<bool> askPermission() async {
    calls.add('ask');
    return allowed;
  }

  @override
  Future<String?> token() async => current;

  @override
  Stream<String> get tokenChanges => tokens.stream;

  @override
  Future<void> deleteToken() async => calls.add('deleteToken');

  @override
  Stream<PushData> get received => const Stream.empty();

  @override
  Stream<PushData> get opened => taps.stream;

  @override
  Future<PushData?> startedBy() async => null;
}

Answer _device(String id) => Answer({
  'id': id,
  'platform': 'ANDROID',
  'createdAt': '2027-01-01T10:00:00.000Z',
}, 201);

void main() {
  late _Messaging messaging;
  late ApiAdapter api;
  late SharedPreferencesWithCache settings;
  late NotificationRepositoryRemote notifications;
  late PushRegistration registration;
  late ApiClient client;

  setUp(() async {
    messaging = _Messaging();
    api = ApiAdapter({
      'GET /v1/push-settings': const Answer({
        'webPushEnabled': false,
        'phonePushEnabled': true,
      }),
      'POST /v1/push-devices': _device('device-1'),
    });
    settings = await testSettings();
    client = ApiClient(
      baseUrl: 'https://api.example.com',
      store: SessionStoreFake('t'),
      language: () => 'en',
      report: (_) {},
      adapter: api,
    );
    addTearDown(client.close);
    registration = PushRegistration(
      messaging: messaging,
      api: client.sdk.getNotificationsApi(),
      settings: settings,
      platform: PhonePlatform.ANDROID,
    );
    notifications = NotificationRepositoryRemote(
      messaging: messaging,
      registration: registration,
      api: client.sdk.getNotificationsApi(),
      settings: settings,
      system: SystemCallsFake(),
      events: client.sessionEvents,
    );
    addTearDown(notifications.dispose);
  });

  test('nothing is registered before the person agreed', () async {
    await notifications.start('me');

    expect(notifications.current, PushStatus.ask);
    expect(api.calls, ['GET /v1/push-settings']);
    expect(messaging.calls, isEmpty);
  });

  test('registers after yes, and again for a new token', () async {
    await notifications.start('me');

    await notifications.enable();

    expect(notifications.current, PushStatus.on);
    expect(settings.getString(pushDeviceKey), 'device-1');
    expect(jsonDecode(api.requests.last.data as String), {
      'token': 'token-of-this-phone',
      'platform': 'ANDROID',
    });

    api.answers['POST /v1/push-devices'] = _device('device-2');
    messaging.tokens.add('another');
    await pumpEventQueue();

    expect(api.calls.last, 'DELETE /v1/push-devices/device-1');
    expect(settings.getString(pushDeviceKey), 'device-2');
  });

  test('registers again when the login was replaced by a new one', () async {
    // What the API answers when the second step is switched on or off.
    Answer withToken(String token) => Answer({}, 200, {
      'set-auth-token': [token],
    });
    int registered() =>
        api.calls.where((call) => call == 'POST /v1/push-devices').length;
    await notifications.start('me');
    await notifications.enable();
    expect(registered(), 1);

    api.answers['POST /api/auth/two-factor/disable'] = withToken('t');
    await client.dio.post<void>('/api/auth/two-factor/disable');
    await pumpEventQueue();
    expect(registered(), 1, reason: 'it is still the same login');

    api.answers['POST /api/auth/two-factor/disable'] = withToken('new');
    await client.dio.post<void>('/api/auth/two-factor/disable');
    await pumpEventQueue();
    expect(registered(), 2);
    expect(api.requests.last.headers['authorization'], 'Bearer new');
  });

  test('taking it back deletes the registration and the token', () async {
    await notifications.start('me');
    await notifications.enable();

    await registration.unregister();

    expect(api.calls.last, 'DELETE /v1/push-devices/device-1');
    expect(messaging.calls.last, 'deleteToken');
    expect(settings.getString(pushDeviceKey), isNull);
  });

  test('a phone that refuses is not registered', () async {
    messaging.allowed = false;
    await notifications.start('me');

    await notifications.enable();

    expect(notifications.current, PushStatus.denied);
    expect(api.calls, isNot(contains('POST /v1/push-devices')));
  });

  test('"not now" is remembered for this person only', () async {
    await notifications.start('me');
    await notifications.disable();

    await notifications.start('me');
    expect(notifications.current, PushStatus.off);

    await notifications.start('somebody-else');
    expect(notifications.current, PushStatus.ask);
  });

  test('without the files of Firebase there are none', () async {
    messaging.available = false;

    await notifications.start('me');

    expect(notifications.current, PushStatus.unavailable);
    expect(api.calls, isEmpty);
  });

  test('a tapped notification says where to go', () async {
    final targets = <PushTarget>[];
    notifications.opened.listen(targets.add);

    messaging.taps
      ..add({'type': 'CALL_ENDED', 'callId': 'x'})
      ..add({'organizationId': 'o1', 'conversationId': 'c1'});
    await pumpEventQueue();

    expect(targets, [(organizationId: 'o1', conversationId: 'c1')]);
  });

  test('a closed app rings for a call and stops when it ends', () async {
    final system = SystemCallsFake();

    await showPush({
      'type': 'CALL_RINGING',
      'callId': 'call-1',
      'callerName': 'Azad',
      'video': 'true',
      'recorded': 'false',
    }, system);
    await showPush({'type': 'CALL_ENDED', 'callId': 'call-1'}, system);
    await showPush({'type': 'MESSAGE_CREATED'}, system);

    expect(system.calls, ['ring call-1 Azad true false', 'end call-1']);
  });
}
