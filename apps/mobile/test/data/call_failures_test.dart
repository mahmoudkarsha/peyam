import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/data/services/call_media.dart';
import 'package:mobile/domain/models/call.dart';
import 'package:mobile/domain/models/chat.dart';

import '../../testing/fakes/api_adapter.dart';
import '../../testing/fakes/call_rig.dart';

void main() {
  late CallRig rig;

  setUp(() async {
    rig = CallRig();
    await rig.start();
  });

  CallSession? session() => rig.calls.current.session;

  CallEndReason reason() => rig.notices.whereType<CallOver>().single.reason;

  void ring({String route = 'DIRECT'}) =>
      rig.live.emit('CALL_RINGING', {'call': wireCall(route: route)});

  test('no answer from the server is a problem, not a call', () async {
    rig.live.answer = (_, _) => null;

    await rig.calls.call(directTalk, video: false);

    expect(session(), isNull);
    expect(rig.notices.single, isA<CallProblem>());
  });

  test('without relay servers the direct call still begins', () async {
    rig.api.answers['GET /v1/relay-credentials'] = Answer.problem(503, 'X');

    await rig.calls.call(directTalk, video: false);

    expect(rig.media.direct.relays, isEmpty);
    expect(session()!.phase, CallPhase.ringingOut);
  });

  test('a room without an address ends in a problem', () async {
    rig.connection = wireConnection(route: 'MEDIA_SERVER')
      ..remove('mediaServer');

    await rig.calls.call(directTalk, video: false);
    await pumpEventQueue();

    expect(session(), isNull);
    expect(rig.notices.whereType<CallProblem>(), hasLength(1));
    expect(rig.sent.last, 'CALL_HANG_UP');
  });

  test('hanging up while connecting tells the server', () async {
    final started = rig.calls.call(directTalk, video: false);
    await rig.calls.hangUp();
    await started;

    expect(session(), isNull);
    expect(rig.sent, isNot(contains('CALL_OFFER')));
  });

  test('a call that cannot be joined is said', () async {
    rig.api.answers['GET /v1/calls/gone'] = Answer.problem(404, 'NOT_FOUND');

    await rig.calls.join('gone');
    await pumpEventQueue();

    expect(rig.notices.single, isA<CallProblem>());
    expect(session(), isNull);
  });

  test('a call that is not listed is fetched to be joined', () async {
    rig.api.answers['GET /v1/calls/call-1'] = Answer(
      wireCall(route: 'MEDIA_SERVER', group: 'Team'),
    );
    rig.api.answers['POST /v1/calls/call-1/join'] = Answer(
      wireConnection(route: 'MEDIA_SERVER'),
    );

    await rig.calls.join('call-1');

    expect(session()!.title, 'Team');
    expect(session()!.isGroup, isTrue);
    expect(session()!.phase, CallPhase.active);
  });

  test('a refused join leaves no call', () async {
    rig.live.emit('CALL_STARTED', {
      'call': wireCall(route: 'MEDIA_SERVER', group: 'Team'),
    });
    rig.api.answers['POST /v1/calls/call-1/join'] = Answer.problem(
      409,
      'CALL_FULL',
    );

    await rig.calls.join('call-1');
    await pumpEventQueue();

    expect(session(), isNull);
    expect(rig.notices.whereType<CallProblem>(), hasLength(1));
  });

  test('a ringing call that the server no longer has goes quiet', () async {
    ring();

    await rig.calls.refresh();
    await rig.wait();

    expect(session(), isNull);
    expect(reason(), CallEndReason.noAnswer);
  });

  test('a call that already rings is picked up at the start', () async {
    rig.api.answers['GET /v1/calls'] = Answer({
      'items': [wireCall()],
    });

    await rig.calls.refresh();

    expect(session()!.phase, CallPhase.ringingIn);
    expect(rig.calls.current.running.keys, ['c1']);
  });

  test('the settings of the organization decide what is offered', () async {
    rig.api.answers['GET /v1/organization-settings'] = const Answer({
      'singleDevice': false,
      'maxUploadSizeBytes': 10,
      'callsEnabled': true,
      'videoEnabled': false,
      'groupCallsEnabled': false,
      'screenSharingEnabled': true,
      'maxCallParticipants': 8,
      'recordingEnabled': false,
      'recordingRetentionDays': null,
      'groupCallsAvailable': true,
      'recordingAvailable': false,
      'secondStepRequired': false,
      'isReadOnly': false,
    });

    rig.live.emit('ORGANIZATION_SETTINGS_CHANGED', {});
    await pumpEventQueue();

    final settings = rig.calls.current.settings;
    expect(settings.videoEnabled, isFalse);
    expect(settings.groupCallsEnabled, isFalse);
    expect(settings.screenSharingEnabled, isTrue);
  });

  test('without the live connection a direct call is lost', () async {
    await rig.connected();

    rig.live.setConnected(value: false);
    await rig.wait();

    expect(session(), isNull);
    expect(reason(), CallEndReason.failed);
  });

  test('a connection that fails ends the call', () async {
    await rig.connected();

    rig.media.direct.change(PeerState.failed);
    await rig.wait();

    expect(reason(), CallEndReason.failed);
    expect(rig.sent.last, 'CALL_HANG_UP');
  });

  test('a room that is lost twice ends the call', () async {
    rig.api.answers['POST /v1/calls/call-1/join'] = Answer.problem(500, 'X');
    await rig.inRoom();

    rig.media.media.happen(RoomState.lost);
    await rig.wait();

    expect(session(), isNull);
    expect(reason(), CallEndReason.failed);
  });

  test('the new names of people in the room are looked up', () async {
    rig.api.answers['GET /v1/calls/call-1'] = Answer({
      ...wireCall(route: 'MEDIA_SERVER'),
      'participants': [
        {'userId': 'user-3', 'name': 'Lana'},
      ],
    });
    await rig.inRoom();

    rig.media.media.others = ['user-2', 'user-3'];
    rig.media.media.happen(RoomState.changed);
    await rig.wait();

    expect(session()!.members.last.person.name, 'Lana');
  });

  test('who is in a call follows the server', () async {
    await rig.inRoom();
    rig.live
      ..emit('CALL_STARTED', {'call': wireCall(route: 'MEDIA_SERVER')})
      ..emit('CALL_PARTICIPANTS_CHANGED', {
        'callId': 'call-1',
        'conversationId': 'c1',
        'participants': [
          {'userId': 'user-2', 'name': 'Azad Karim'},
        ],
      });

    final running = rig.calls.current.running['c1']!;
    expect(running.participants.single.name, 'Azad Karim');
    expect(session()!.members.last.person.name, 'Azad Karim');
  });

  test('the phone screen answers a call that rings', () async {
    ring();

    await rig.calls.answerFromSystem('call-1');

    expect(rig.sent, ['CALL_ANSWER']);
    expect(session()!.phase, CallPhase.connecting);
  });

  test('the phone screen answers a call that is gone', () async {
    await rig.calls.answerFromSystem('old');
    await pumpEventQueue();

    expect(rig.system.calls, contains('end old'));
    expect(reason(), CallEndReason.noAnswer);
  });

  test('declining on the phone screen rejects or hangs up', () async {
    ring();
    await rig.calls.rejectFromSystem('call-1');
    expect(rig.sent, ['CALL_REJECT']);

    await rig.connected();
    await rig.calls.rejectFromSystem('call-1');
    expect(rig.sent.last, 'CALL_HANG_UP');
    expect(session(), isNull);
  });

  test('another call is declined, over HTTP without live', () async {
    rig.live.isConnected = false;

    await rig.calls.rejectFromSystem('call-9');

    expect(rig.api.calls, contains('POST /v1/calls/call-9/reject'));
  });

  test('the ringing sound stops while the app is in the back', () async {
    ring();

    rig.calls.setInFront(value: false);
    expect(rig.device.tone, isNull);
    rig.calls.setInFront(value: true);
    expect(rig.device.tone, isNotNull);
  });

  test('a group conversation starts a call as a group', () async {
    rig.connection = wireConnection(route: 'MEDIA_SERVER');

    await rig.calls.call(
      Conversation(
        id: 'c1',
        type: ConversationType.group,
        name: 'Team',
        myRole: ConversationRole.member,
        memberCount: 3,
        lastNumber: 0,
        unreadCount: 0,
        lastActivityAt: DateTime(2027),
      ),
      video: false,
    );

    expect(session()!.phase, CallPhase.active);
    expect(session()!.isSpeakerOn, isTrue);
    expect(session()!.title, 'Team');
  });
}
