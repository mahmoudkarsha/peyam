import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/data/repositories/calls/call_repository_remote.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:mobile/data/services/call_device.dart';
import 'package:mobile/data/services/call_media.dart';
import 'package:mobile/domain/models/call.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/shared/errors/api_error.dart';

import '../../testing/fakes/api_adapter.dart';
import '../../testing/fakes/call_device_fake.dart';
import '../../testing/fakes/call_media_fake.dart';
import '../../testing/fakes/live_connection_fake.dart';
import '../../testing/fakes/session_store_fake.dart';
import '../../testing/fakes/system_calls_fake.dart';

const _person = {'userId': 'user-2', 'name': 'Azad'};

final _direct = Conversation(
  id: 'c1',
  type: ConversationType.direct,
  myRole: ConversationRole.member,
  memberCount: 2,
  lastNumber: 0,
  unreadCount: 0,
  lastActivityAt: DateTime(2027),
  otherMember: const Person(userId: 'user-2', name: 'Azad'),
);

Map<String, Object?> _call({
  String route = 'DIRECT',
  bool recorded = false,
  bool video = false,
  String myState = 'RINGING',
  String? group,
}) => {
  'id': 'call-1',
  'conversationId': 'c1',
  'conversationName': ?group,
  'route': route,
  'status': 'RINGING',
  'myState': myState,
  'video': video,
  'recorded': recorded,
  'startedBy': _person,
  'participants': [_person],
  'offer': 'their-offer',
  'startedAt': '2027-01-01T10:00:00.000Z',
};

Map<String, Object?> _connection({
  String route = 'DIRECT',
  bool recorded = false,
  bool video = false,
}) => {
  'callId': 'call-1',
  'conversationId': 'c1',
  'route': route,
  'video': video,
  'recorded': recorded,
  if (route == 'MEDIA_SERVER')
    'mediaServer': {
      'url': 'wss://media.example.com',
      'token': 'media-token',
      'expiresAt': '2027-01-01T10:10:00.000Z',
    },
};

void main() {
  late ApiAdapter api;
  late LiveConnectionFake live;
  late CallMediaFake media;
  late CallDeviceFake device;
  late SystemCallsFake system;
  late ApiClient client;
  late CallRepositoryRemote calls;
  late List<CallNotice> notices;
  var connection = _connection();

  setUp(() async {
    connection = _connection();
    api = ApiAdapter({
      'GET /v1/calls': const Answer({'items': <Object>[], 'nextCursor': null}),
      'GET /v1/relay-credentials': const Answer({
        'iceServers': [
          {
            'urls': ['turn:relay.example.com'],
            'username': 'u',
            'credential': 'p',
          },
        ],
        'expiresAt': '2027-01-01T11:00:00.000Z',
      }),
    });
    live = LiveConnectionFake()..isConnected = true;
    live.answer = (type, data) => type == 'CALL_START'
        ? {'ok': true, 'connection': connection}
        : {'ok': true};
    media = CallMediaFake();
    device = CallDeviceFake();
    system = SystemCallsFake();
    client = ApiClient(
      baseUrl: 'https://api.example.com',
      store: SessionStoreFake('t'),
      language: () => 'en',
      report: (_) {},
      adapter: api,
    );
    calls = CallRepositoryRemote(
      userId: 'me',
      calls: client.sdk.getCallsApi(),
      settings: client.sdk.getOrganizationSettingsApi(),
      live: live,
      media: media,
      device: device,
      system: system,
      interruptionTime: const Duration(milliseconds: 20),
    );
    notices = [];
    calls.notices.listen(notices.add);
    addTearDown(() async {
      await calls.dispose();
      client.close();
    });
    await calls.start();
  });

  Future<void> wait() => Future<void>.delayed(const Duration(milliseconds: 60));

  List<String> sent() => [for (final (type, _) in live.sent) type];

  CallEndReason reason() => notices.whereType<CallOver>().single.reason;

  test('a direct call offers, takes the answer and hangs up', () async {
    await calls.call(_direct, video: false);

    expect(sent(), ['CALL_START', 'CALL_OFFER']);
    expect(calls.current.session!.phase, CallPhase.ringingOut);
    expect(media.direct.relays.single.credential, 'p');
    expect(device.tone, RingTone.outgoing);

    media.direct.find('mine');
    expect(sent().last, 'ICE_CANDIDATE_SEND');

    live
      ..emit('ICE_CANDIDATE_ADDED', {
        'callId': 'call-1',
        'candidate': {'candidate': 'early'},
      })
      ..emit('CALL_ANSWERED', {'callId': 'call-1', 'answer': 'their-answer'});
    await wait();
    // Their way waited for the answer.
    expect(
      media.direct.calls,
      containsAllInOrder(['accept their-answer', 'add early']),
    );

    media.direct.change(PeerState.connected);
    expect(calls.current.session!.phase, CallPhase.active);
    expect(device.tone, isNull);
    expect(device.calls, contains('inCall false false false true'));

    await calls.toggleMicrophone();
    expect(calls.current.session!.isMuted, isTrue);

    await calls.hangUp();
    expect(calls.current.session, isNull);
    expect(sent().last, 'CALL_HANG_UP');
    expect(media.direct.calls.last, 'close');
    expect(device.calls.last, 'callOver');
  });

  test('a connection that does not come back ends the call', () async {
    await calls.call(_direct, video: false);
    media.direct.change(PeerState.connected);
    media.direct.change(PeerState.interrupted);
    expect(calls.current.session!.phase, CallPhase.reconnecting);

    await wait();

    expect(calls.current.session, isNull);
    expect(reason(), CallEndReason.failed);
  });

  test('a refusal is said and nothing is left', () async {
    live.answer = (_, _) => {
      'ok': false,
      'problem': {'status': 403, 'code': 'CALL_DISABLED'},
    };

    await calls.call(_direct, video: false);

    expect(calls.current.session, isNull);
    final problem = notices.whereType<CallProblem>().single;
    expect((problem.error as ApiError).rawCode, 'CALL_DISABLED');
    expect(media.peers, 0);
  });

  /// A call of the group that goes on already, and the way into it.
  void runsAlready() {
    final running = {
      ..._call(route: 'MEDIA_SERVER', group: 'Team'),
      'id': 'call-2',
      'status': 'ACTIVE',
      'myState': 'INVITED',
    };
    api.answers['GET /v1/calls'] = Answer({
      'items': [running],
      'nextCursor': null,
    });
    api.answers['POST /v1/calls/call-2/join'] = Answer({
      ..._connection(route: 'MEDIA_SERVER'),
      'callId': 'call-2',
    });
  }

  void expectJoined() {
    expect(api.calls, contains('POST /v1/calls/call-2/join'));
    expect(calls.current.session!.callId, 'call-2');
    expect(media.media.calls, contains('connect wss://media.example.com'));
    expect(notices.whereType<CallProblem>(), isEmpty);
  }

  test('starting where a call runs already joins it', () async {
    runsAlready();
    live.answer = (type, _) => type == 'CALL_START'
        ? {
            'ok': false,
            'problem': {
              'status': 409,
              'code': 'CALL_IN_PROGRESS',
              'callId': 'call-2',
            },
          }
        : {'ok': true};

    await calls.call(_direct, video: false);
    await wait();

    expectJoined();
  });

  test('the same over HTTP, without the live connection', () async {
    runsAlready();
    live.isConnected = false;
    api.answers['POST /v1/calls'] = const Answer({
      'status': 409,
      'code': 'CALL_IN_PROGRESS',
      'callId': 'call-2',
    }, 409);

    await calls.call(_direct, video: false);
    await wait();

    expect(api.calls, contains('POST /v1/calls'));
    expectJoined();
  });

  test('a room that the server closes is a call that ended', () async {
    connection = _connection(route: 'MEDIA_SERVER');
    await calls.call(_direct, video: false);

    media.media.happen(RoomState.deleted);
    await wait();

    expect(reason(), CallEndReason.ended);
    expect(calls.current.session, isNull);
  });

  test('without the microphone nothing is sent', () async {
    device.microphone = false;

    await calls.call(_direct, video: false);

    expect(live.sent, isEmpty);
    expect(notices.single, isA<CallPermissionMissing>());
    expect(calls.current.session, isNull);
  });

  test('a call that rings in the back is shown by the phone', () async {
    calls.setInFront(value: false);

    live.emit('CALL_RINGING', {'call': _call(recorded: true)});

    expect(system.calls, ['ring call-1 Azad false true']);
    expect(calls.current.session!.phase, CallPhase.ringingIn);
    expect(calls.current.session!.isRecorded, isTrue);
  });

  test('answering takes the offer, and keeps ways that came early', () async {
    live.emit('CALL_RINGING', {'call': _call()});
    expect(device.tone, RingTone.incoming);
    live.emit('ICE_CANDIDATE_ADDED', {
      'callId': 'call-1',
      'candidate': {'candidate': 'early'},
    });

    await calls.accept();

    expect(
      media.direct.calls,
      containsAllInOrder(['open false', 'answer their-offer', 'add early']),
    );
    expect(sent(), ['CALL_ANSWER']);
    expect(system.calls, contains('end call-1'));
  });

  test('saying no sends it and opens nothing', () async {
    live.emit('CALL_RINGING', {'call': _call()});

    await calls.reject();

    expect(sent(), ['CALL_REJECT']);
    expect(media.peers, 0);
    expect(calls.current.session, isNull);
  });

  test('a recorded call waits for the person before it connects', () async {
    connection = _connection(route: 'MEDIA_SERVER', recorded: true);

    await calls.call(_direct, video: false);

    expect(calls.current.session!.phase, CallPhase.notice);
    expect(media.rooms, 0);

    await calls.confirmRecording();

    expect(media.media.calls.first, 'connect wss://media.example.com');
    expect(calls.current.session!.isRecorded, isTrue);
    expect(calls.current.session!.phase, CallPhase.ringingOut);

    media.media.others = ['user-2'];
    media.media.happen(RoomState.changed);
    expect(calls.current.session!.phase, CallPhase.active);
    expect(calls.current.session!.members.last.person.name, 'Azad');
  });

  test('joining a recorded call asks nothing before the word', () async {
    live.emit('CALL_STARTED', {
      'call': _call(route: 'MEDIA_SERVER', recorded: true, group: 'Team'),
    });
    api.answers['POST /v1/calls/call-1/join'] = Answer(
      _connection(route: 'MEDIA_SERVER', recorded: true),
    );

    await calls.join('call-1');

    expect(calls.current.session!.phase, CallPhase.notice);
    expect(api.calls, isNot(contains('POST /v1/calls/call-1/join')));

    await calls.confirmRecording();

    expect(api.calls, contains('POST /v1/calls/call-1/join'));
    expect(calls.current.session!.phase, CallPhase.active);
    expect(calls.current.session!.isGroup, isTrue);
  });

  test('why a call ended is said, and the room is left', () async {
    connection = _connection(route: 'MEDIA_SERVER');
    await calls.call(_direct, video: false);

    media.media.happen(RoomState.removed);
    await wait();

    expect(reason(), CallEndReason.removed);
    expect(media.media.calls.last, 'leave');
  });

  test('the end from the server ends it here', () async {
    live.emit('CALL_RINGING', {'call': _call()});

    live.emit('CALL_ENDED', {
      'callId': 'call-1',
      'conversationId': 'c1',
      'reason': 'ANSWERED_ELSEWHERE',
    });
    await wait();

    expect(reason(), CallEndReason.answeredElsewhere);
    expect(calls.current.session, isNull);
    expect(calls.current.running, isEmpty);
  });

  test('a room that gives up is entered once more', () async {
    connection = _connection(route: 'MEDIA_SERVER');
    api.answers['POST /v1/calls/call-1/join'] = Answer(connection);
    await calls.call(_direct, video: false);
    media.media.others = ['user-2'];
    media.media.happen(RoomState.changed);
    final first = media.media;
    media.media = MediaRoomFake()..others = ['user-2'];

    first.happen(RoomState.lost);
    await wait();

    expect(api.calls, contains('POST /v1/calls/call-1/join'));
    expect(media.rooms, 2);
    expect(calls.current.session!.phase, CallPhase.active);
  });

  test('whoever was muted stays muted when the room comes back', () async {
    connection = _connection(route: 'MEDIA_SERVER', video: true);
    api.answers['POST /v1/calls/call-1/join'] = Answer(connection);
    await calls.call(_direct, video: true);
    media.media.others = ['user-2'];
    media.media.happen(RoomState.changed);
    await calls.toggleMicrophone();
    await calls.toggleCamera();
    final first = media.media;
    media.media = MediaRoomFake()..others = ['user-2'];

    first.happen(RoomState.lost);
    await wait();

    expect(media.media.calls, contains('connect wss://media.example.com'));
    expect(media.media.calls, isNot(contains('microphone true')));
    expect(media.media.calls, isNot(contains('camera true')));
    expect(calls.current.session!.isMuted, isTrue);
  });

  test('joining a video call leaves the camera off', () async {
    live.emit('CALL_STARTED', {
      'call': _call(route: 'MEDIA_SERVER', video: true, group: 'Team'),
    });
    api.answers['POST /v1/calls/call-1/join'] = Answer(
      _connection(route: 'MEDIA_SERVER', video: true),
    );

    await calls.join('call-1');

    expect(media.media.calls, contains('microphone true'));
    expect(media.media.calls, isNot(contains('camera true')));
    expect(calls.current.session!.isCameraOn, isFalse);
  });

  test('disposing leaves the call and silences the phone', () async {
    await calls.call(_direct, video: false);

    await calls.dispose();

    expect(sent().last, 'CALL_HANG_UP');
    expect(system.calls, contains('endAll'));
    expect(media.direct.calls.last, 'close');
    expect(device.tone, isNull);
  });
}
