import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/domain/models/call.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/domain/models/media.dart';

import '../../testing/chats.dart';

const _record = CallRecord(
  video: false,
  missed: false,
  duration: Duration.zero,
  recorded: false,
);

void main() {
  test('people and recording change, the rest of a call stays', () {
    final ringing = Call(
      id: 'call-1',
      conversationId: 'c2',
      conversationName: 'Team',
      route: CallRoute.mediaServer,
      video: true,
      recorded: false,
      startedBy: aram,
      isRingingForMe: true,
      offer: 'offer',
    );

    final joined = ringing.copyWith(participants: [aram, me], recorded: true);

    expect(joined.participants.map((p) => p.name), ['Aram Qadir', 'Sara']);
    expect(joined.recorded, isTrue);
    expect(joined.conversationName, 'Team');
    expect(joined.isRingingForMe, isTrue);
    expect(joined.offer, 'offer');
    expect(ringing.copyWith().participants, isEmpty);
  });

  test('a session keeps its values when one is changed', () {
    final session = CallSession(
      phase: CallPhase.ringingOut,
      conversationId: 'c1',
      title: 'Aram Qadir',
      video: false,
      isMuted: true,
    );

    final active = session.copyWith(phase: CallPhase.active, callId: 'call-1');

    expect(active.phase, CallPhase.active);
    expect(active.callId, 'call-1');
    expect(active.title, 'Aram Qadir');
    expect(active.isMuted, isTrue);
  });

  test('everything is offered until the organization says otherwise', () {
    final snapshot = CallSnapshot();

    expect(snapshot.settings.callsEnabled, isTrue);
    expect(snapshot.settings.screenSharingEnabled, isFalse);
    expect(snapshot.session, isNull);
  });

  test('a past call is named after the group, the other one, or nobody', () {
    PastCall past({String? name, bool hasOther = false}) => PastCall(
      id: 'm1',
      endedAt: DateTime(2026),
      startedBy: me,
      record: _record,
      conversationId: 'c1',
      type: testDirect().type,
      name: name,
      otherMember: hasOther ? aram : null,
    );

    expect(past(name: 'Team', hasOther: true).title, 'Team');
    expect(past(hasOther: true).title, 'Aram Qadir');
    expect(past().title, '');
  });

  test('the player keeps its note while it moves on', () {
    final playing = Playback(id: 'm1').copyWith(isPlaying: true, speed: 1.5);
    final later = playing.copyWith(
      position: Duration(seconds: 2),
      duration: Duration(seconds: 3),
    );

    expect(later.id, 'm1');
    expect(later.isPlaying, isTrue);
    expect(later.speed, 1.5);
    expect(later.position, const Duration(seconds: 2));
    expect(later.duration, const Duration(seconds: 3));
  });
}
