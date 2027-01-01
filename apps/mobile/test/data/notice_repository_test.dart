import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/data/repositories/notice/notice_repository.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:mobile/domain/models/notice.dart';

import '../../testing/fakes/api_adapter.dart';
import '../../testing/fakes/live_connection_fake.dart';
import '../../testing/fakes/session_store_fake.dart';

Map<String, Object> _notice(String status) => {
  'status': status,
  'recordingEnabled': true,
  'changedAt': '2026-12-31T10:00:00.000Z',
};

void main() {
  late ApiAdapter api;
  late LiveConnectionFake live;
  late NoticeRepositoryRemote notices;

  setUp(() {
    api = ApiAdapter({
      'GET /v1/recording-notice': Answer(_notice('PENDING')),
      'POST /v1/recording-notice/confirm': Answer(_notice('CONFIRMED')),
    });
    live = LiveConnectionFake();
    final client = ApiClient(
      baseUrl: 'https://api.example.com',
      store: SessionStoreFake('t'),
      language: () => 'en',
      report: (_) {},
      adapter: api,
    );
    addTearDown(client.close);
    notices = NoticeRepositoryRemote(
      api: client.sdk.getOrganizationSettingsApi(),
      live: live,
    );
  });

  Future<List<RecordingNotice?>> watched() async {
    final seen = <RecordingNotice?>[];
    final subscription = notices.watch().listen(seen.add);
    addTearDown(subscription.cancel);
    await pumpEventQueue();
    return seen;
  }

  test('a waiting notice is shown until it is confirmed', () async {
    final seen = await watched();
    expect(seen.single!.recordingEnabled, isTrue);
    expect(seen.single!.changedAt, DateTime.utc(2026, 12, 31, 10));

    await notices.confirm(seen.single!);
    await pumpEventQueue();

    expect(seen.last, isNull);
    expect(jsonDecode(api.requests.last.data as String), {
      'changedAt': '2026-12-31T10:00:00.000Z',
    });
  });

  test('a change comes over the live connection', () async {
    final seen = await watched();

    live
      ..emit('OTHER', {})
      ..emit('RECORDING_NOTICE_CHANGED', {'notice': _notice('NONE')})
      ..emit('RECORDING_NOTICE_CHANGED', {'notice': _notice('PENDING')});
    await pumpEventQueue();

    expect(seen, hasLength(3));
    expect(seen[1], isNull);
    expect(seen[2], isNotNull);
  });

  test('after a reconnection it is asked again', () async {
    api.isOffline = true;
    final seen = await watched();
    expect(seen.single, isNull);

    api.isOffline = false;
    live.setConnected(value: true);
    await pumpEventQueue();

    expect(seen.last!.recordingEnabled, isTrue);
  });
}
