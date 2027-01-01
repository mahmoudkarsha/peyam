import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/data/services/call_media.dart';
import 'package:mobile/domain/models/call.dart';

import '../../testing/fakes/api_adapter.dart';
import '../../testing/fakes/call_rig.dart';

void main() {
  late CallRig rig;

  setUp(() async {
    rig = CallRig();
    await rig.start();
  });

  CallSession session() => rig.calls.current.session!;

  test('microphone, camera and speaker switch in a direct call', () async {
    await rig.connected();

    await rig.calls.toggleCamera();
    await rig.calls.toggleSpeaker();
    await rig.calls.switchCamera();
    await rig.calls.toggleMicrophone();
    await rig.calls.toggleMicrophone();

    expect(session().isCameraOn, isTrue);
    expect(session().isSpeakerOn, isTrue);
    expect(session().isMuted, isFalse);
    expect(
      rig.media.direct.calls,
      containsAllInOrder([
        'camera true',
        'speaker true',
        'switchCamera',
        'microphone false',
        'microphone true',
      ]),
    );
  });

  test('without the camera permission the camera stays off', () async {
    await rig.connected();
    rig.device.camera = false;

    await rig.calls.toggleCamera();
    await pumpEventQueue();

    expect(session().isCameraOn, isFalse);
    final notice = rig.notices.single as CallPermissionMissing;
    expect(notice.isCamera, isTrue);
  });

  test('a video call without camera permission does not begin', () async {
    rig.device.camera = false;

    await rig.calls.call(directTalk, video: true);

    expect(rig.calls.current.session, isNull);
    expect(rig.live.sent, isEmpty);
  });

  test('a voice call in a room becomes a video call by the camera', () async {
    await rig.inRoom();

    await rig.calls.toggleCamera();
    await rig.calls.toggleSpeaker();
    await rig.calls.switchCamera();

    expect(session().video, isTrue);
    expect(session().isCameraOn, isTrue);
    expect(session().isSpeakerOn, isTrue);
    expect(session().members.first.camera, isNotNull);
    expect(rig.media.media.calls, contains('switchCamera'));
  });

  test('the screen is shared and stopped in a direct call', () async {
    await rig.connected();

    await rig.calls.toggleScreen();

    expect(session().isSharing, isTrue);
    expect(rig.live.sent.last.$2, {'callId': 'call-1', 'active': true});
    expect(rig.media.direct.calls, contains('screen true'));
    expect(rig.device.calls, contains('inCall false true false false'));

    await rig.calls.toggleScreen();

    expect(session().isSharing, isFalse);
    expect(rig.media.direct.calls.last, 'screen false');
  });

  test('a refused screen share is said and nothing is shared', () async {
    await rig.inRoom();
    rig.live.answer = (_, _) => {
      'ok': false,
      'problem': {'status': 403, 'code': 'CALL_SCREEN_SHARING_DISABLED'},
    };

    await rig.calls.toggleScreen();
    await pumpEventQueue();

    expect(session().isSharing, isFalse);
    expect(rig.notices.single, isA<CallProblem>());
    expect(rig.media.media.calls, isNot(contains('screen true')));
    expect(rig.device.calls, contains('inCall false false false true'));
  });

  test('a moderator mutes, removes and ends for all', () async {
    await rig.inRoom();

    await rig.calls.mute('user-2', CallSource.microphone);
    await rig.calls.mute('user-2', CallSource.camera);
    await rig.calls.mute('user-2', CallSource.screen);
    await rig.calls.remove('user-2');

    final bodies = [
      for (final r in rig.api.requests)
        if (r.path.endsWith('/mute')) r.data as String,
    ];
    expect(bodies, [
      contains('MICROPHONE'),
      contains('CAMERA'),
      contains('SCREEN'),
    ]);
    expect(rig.api.calls.last, 'DELETE /v1/calls/call-1/participants/user-2');

    await rig.calls.endForAll();
    await rig.wait();

    expect(rig.api.calls, contains('POST /v1/calls/call-1/end'));
    expect(rig.calls.current.session, isNull);
    expect((rig.notices.last as CallOver).reason, CallEndReason.ended);
  });

  test('a refused moderation is said and the call goes on', () async {
    await rig.inRoom();
    rig.api.answers['DELETE /v1/calls/call-1/participants/user-2'] =
        Answer.problem(403, 'FORBIDDEN');

    await rig.calls.remove('user-2');
    await pumpEventQueue();

    expect(rig.notices.single, isA<CallProblem>());
    expect(session().phase, CallPhase.active);
  });

  test('controls without a call do nothing', () async {
    await rig.calls.toggleMicrophone();
    await rig.calls.toggleCamera();
    await rig.calls.toggleSpeaker();
    await rig.calls.toggleScreen();
    await rig.calls.hangUp();
    await rig.calls.reject();
    await rig.calls.accept();

    expect(rig.live.sent, isEmpty);
    expect(rig.notices, isEmpty);
  });

  test('the other one shares the screen and stops', () async {
    await rig.connected();

    rig.live.emit('SCREEN_SHARING_CHANGED', {
      'callId': 'call-1',
      'userId': 'user-2',
      'active': true,
    });
    expect(session().members.last.isSharing, isTrue);

    rig.live.emit('SCREEN_SHARING_CHANGED', {
      'callId': 'call-1',
      'userId': 'user-2',
      'active': false,
    });
    expect(session().members.last.isSharing, isFalse);
  });

  test('a recording that begins marks the call for good', () async {
    await rig.inRoom();
    rig.live.emit('CALL_STARTED', {'call': wireCall(route: 'MEDIA_SERVER')});

    rig.live.emit('CALL_RECORDING_CHANGED', {
      'callId': 'call-1',
      'active': true,
    });
    expect(session().isRecorded, isTrue);
    expect(rig.calls.current.running['c1']!.recorded, isTrue);

    rig.live.emit('CALL_RECORDING_CHANGED', {
      'callId': 'call-1',
      'active': false,
    });
    expect(session().isRecorded, isTrue);
  });

  test('a room that reconnects is shown, and then talks again', () async {
    await rig.inRoom();

    rig.media.media.happen(RoomState.reconnecting);
    expect(session().phase, CallPhase.reconnecting);

    rig.media.media.happen(RoomState.reconnected);
    expect(session().phase, CallPhase.active);
  });

  test('the other one leaving a call of two ends it', () async {
    await rig.inRoom();

    rig.media.media.others = [];
    rig.media.media.happen(RoomState.changed);
    await rig.wait();

    expect(rig.calls.current.session, isNull);
    expect(rig.sent.last, 'CALL_HANG_UP');
  });

  test('a call answered on another device leaves the room', () async {
    await rig.inRoom();

    rig.media.media.happen(RoomState.elsewhere);
    await rig.wait();

    final over = rig.notices.whereType<CallOver>().single;
    expect(over.reason, CallEndReason.answeredElsewhere);
  });
}
