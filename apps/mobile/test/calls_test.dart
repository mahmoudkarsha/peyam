import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:livekit_client/livekit_client.dart' as lk;
import 'package:messenger_mobile/core/i18n.dart';
import 'package:messenger_mobile/core/models.dart';
import 'package:messenger_mobile/core/socket.dart';
import 'package:messenger_mobile/state/calls.dart';
import 'package:messenger_mobile/ui/call_screen.dart' show callClock;
import 'package:messenger_mobile/ui/common.dart';

Map<String, dynamic> _load(String code) => jsonDecode(File('assets/locales/$code.json').readAsStringSync()) as Map<String, dynamic>;

Map<String, dynamic> _message(Map<String, dynamic> extra) => {
      'id': 'm1',
      'uid': 'u1',
      'conversationId': 'c1',
      'seq': 7,
      'senderId': 'a',
      'type': 'text',
      'text': null,
      'file': null,
      'replyTo': null,
      'createdAt': '2026-10-18T10:00:00.000Z',
      'updatedAt': '2026-10-18T10:00:00.000Z',
      'editedAt': null,
      'deletedAt': null,
      ...extra,
    };

void main() {
  group('models', () {
    test('call message with a CallSummary, unknown fields ignored', () {
      final m = Message.fromJson(_message({
        'type': 'call',
        'call': {'callId': 'k1', 'mode': 'sfu', 'video': true, 'status': 'ended', 'durationSec': 125, 'recorded': true, 'future': 1},
        'somethingNew': {'x': 1},
      }));
      expect(m.type, 'call');
      expect(m.call, isNotNull);
      expect(m.call!.callId, 'k1');
      expect(m.call!.mode, 'sfu');
      expect(m.call!.video, isTrue);
      expect(m.call!.missed, isFalse);
      expect(m.call!.durationSec, 125);
      expect(m.call!.recorded, isTrue);
    });

    test('messages without call (absent or null) parse', () {
      expect(Message.fromJson(_message({})).call, isNull);
      expect(Message.fromJson(_message({'call': null})).call, isNull);
      final missed = Message.fromJson(_message({'type': 'call', 'call': {'callId': 'k', 'mode': 'p2p', 'video': false, 'status': 'missed', 'durationSec': 0, 'recorded': false}}));
      expect(missed.call!.missed, isTrue);
    });

    test('org settings: new call settings and their defaults', () {
      final old = OrgSettings.fromJson({'singleDevice': false, 'maxUploadMB': 100, 'allowCalls': true, 'allowVideo': true});
      expect(old.allowGroupCalls, isTrue);
      expect(old.allowScreenShare, isTrue);
      expect(old.maxCallParticipants, 50);
      expect(old.recordCalls, isFalse);
      expect(old.recordCallsChangedAt, isNull);

      final s = OrgSettings.fromJson({
        'singleDevice': true,
        'maxUploadMB': 10,
        'allowCalls': true,
        'allowVideo': false,
        'allowGroupCalls': false,
        'allowScreenShare': false,
        'maxCallParticipants': 8,
        'recordCalls': true,
        'recordCallsChangedAt': '2026-10-18T09:00:00.000Z',
        'recordingRetentionDays': 30,
      });
      expect(s.allowGroupCalls, isFalse);
      expect(s.allowScreenShare, isFalse);
      expect(s.maxCallParticipants, 8);
      expect(s.recordCalls, isTrue);
      expect(s.recordCallsChangedAt, '2026-10-18T09:00:00.000Z');
    });

    test('me: recording notice and owner permission', () {
      Map<String, dynamic> me(Object? notice) => {
            'user': {'id': 'u', 'name': 'U', 'email': 'u@x', 'locale': 'en'},
            'memberships': [],
            'active': {
              'org': {'id': 'o', 'name': 'Org'},
              'role': 'owner',
              'settings': {'singleDevice': false, 'maxUploadMB': 100, 'allowCalls': true, 'allowVideo': true},
              'profile': {'userId': 'u', 'name': 'U'},
              'permissions': {'isOrgAdmin': true, 'isOwner': true, 'canCreateGroups': true},
              'recordingNotice': notice,
            },
          };
      final a = Me.fromJson(me({'recordCalls': true, 'changedAt': '2026-10-18T09:00:00.000Z'})).active!;
      expect(a.isOwner, isTrue);
      expect(a.recordingNotice, const RecordingNotice(recordCalls: true, changedAt: '2026-10-18T09:00:00.000Z'));
      expect(Me.fromJson(me(null)).active!.recordingNotice, isNull);
      // Push payloads carry strings.
      expect(RecordingNotice.fromJson({'recordCalls': '0', 'changedAt': 'x'}), const RecordingNotice(recordCalls: false, changedAt: 'x'));
    });

    test('CallJoinResponse: sfu and p2p', () {
      final sfu = CallJoinResponse.fromJson({
        'callId': 'k1',
        'conversationId': 'c1',
        'mode': 'sfu',
        'video': false,
        'recorded': true,
        'sfu': {'url': 'wss://rtc.example.com', 'token': 'tok'},
        'extra': 'ignored',
      });
      expect(sfu.isSfu, isTrue);
      expect(sfu.recorded, isTrue);
      expect(sfu.sfu!.url, 'wss://rtc.example.com');
      expect(sfu.sfu!.token, 'tok');

      final p2p = CallJoinResponse.fromJson({'callId': '', 'conversationId': 'c1', 'mode': 'p2p', 'video': true, 'recorded': false, 'sfu': null});
      expect(p2p.isSfu, isFalse);
      expect(p2p.callId, '');
      expect(p2p.video, isTrue);
      expect(p2p.sfu, isNull);
    });

    test('ActiveCall', () {
      final a = ActiveCall.fromJson({
        'callId': 'k',
        'conversationId': 'c',
        'startedBy': 'u',
        'video': true,
        'recorded': false,
        'participantIds': ['u', 'v'],
        'screenSharerId': null,
        'startedAt': '2026-10-18T09:00:00.000Z',
      });
      expect(a.participantIds, ['u', 'v']);
      expect(a.screenSharerId, isNull);
      expect(a.copyWith(screenSharerId: 'v').screenSharerId, 'v');
      expect(a.copyWith(screenSharerId: 'v').copyWith().screenSharerId, 'v');
      expect(a.copyWith(screenSharerId: 'v').copyWith(screenSharerId: null).screenSharerId, isNull);
    });
  });

  group('acks', () {
    test('CALL_IN_PROGRESS carries the running callId (top level or in data)', () {
      for (final res in [
        {'ok': false, 'error': 'busy', 'code': 'CALL_IN_PROGRESS', 'callId': 'k9'},
        {'ok': false, 'error': 'busy', 'code': 'CALL_IN_PROGRESS', 'data': {'callId': 'k9'}},
      ]) {
        try {
          parseAck(res);
          fail('should throw');
        } on SocketAckException catch (e) {
          expect(e.code, 'CALL_IN_PROGRESS');
          expect(existingCallIdFrom(e), 'k9');
        }
      }
      expect(existingCallIdFrom(SocketAckException('x', 'CALL_IN_PROGRESS', {'callId': ''})), isNull);
      expect(parseAck({'ok': true, 'data': {'a': 1}}), {'a': 1});
    });
  });

  group('path selection', () {
    const sfu = CallJoinResponse(callId: 'k', conversationId: 'c', mode: 'sfu', video: false, recorded: false);
    const p2p = CallJoinResponse(callId: '', conversationId: 'c', mode: 'p2p', video: false, recorded: false);

    test('the server decides the path', () {
      expect(routeForStart(res: sfu, isGroup: false), StartRoute.sfu);
      expect(routeForStart(res: sfu, isGroup: true), StartRoute.sfu);
      expect(routeForStart(res: p2p, isGroup: false), StartRoute.p2p);
    });

    test('errors', () {
      expect(routeForStart(errorCode: 'CALL_IN_PROGRESS', isGroup: true), StartRoute.joinExisting);
      // Older server without call:start: 1:1 falls back to P2P, groups fail.
      expect(routeForStart(errorCode: 'TIMEOUT', isGroup: false), StartRoute.p2p);
      expect(routeForStart(errorCode: 'TIMEOUT', isGroup: true), StartRoute.fail);
      for (final code in ['CALLS_DISABLED', 'VIDEO_DISABLED', 'CALLS_NOT_ALLOWED', 'SFU_UNAVAILABLE', 'CLIENT_UPGRADE_REQUIRED', 'BUSY', 'ALREADY_IN_CALL', 'CALL_FULL']) {
        expect(routeForStart(errorCode: code, isGroup: false), StartRoute.fail, reason: code);
      }
    });

    test('recorded calls show the pre-join notice unless already consented', () {
      expect(needsPrejoin(recorded: true, consented: false), isTrue);
      expect(needsPrejoin(recorded: true, consented: true), isFalse);
      expect(needsPrejoin(recorded: false, consented: false), isFalse);
    });

    test('LiveKit disconnect reasons', () {
      expect(endReasonFor(lk.DisconnectReason.participantRemoved), 'removed');
      expect(endReasonFor(lk.DisconnectReason.roomDeleted), 'ended-by-host');
      expect(endReasonFor(lk.DisconnectReason.clientInitiated), 'ended');
      expect(endReasonFor(lk.DisconnectReason.serverShutdown), 'failed');
      expect(endReasonFor(null), 'failed');
    });

    test('group layout', () {
      expect(groupLayoutFor(tiles: 3, hasScreenShare: false), GroupLayout.grid);
      expect(groupLayoutFor(tiles: 6, hasScreenShare: false), GroupLayout.grid);
      expect(groupLayoutFor(tiles: 7, hasScreenShare: false), GroupLayout.speaker);
      expect(groupLayoutFor(tiles: 2, hasScreenShare: true), GroupLayout.stage);
    });

    test('moderation rights: host, group admin, org owner/admin', () {
      expect(canModerateCall(hostId: 'me', me: 'me', conversationRole: 'member', isOrgAdmin: false), isTrue);
      expect(canModerateCall(hostId: 'x', me: 'me', conversationRole: 'admin', isOrgAdmin: false), isTrue);
      expect(canModerateCall(hostId: 'x', me: 'me', conversationRole: 'member', isOrgAdmin: true), isTrue);
      expect(canModerateCall(hostId: 'x', me: 'me', conversationRole: 'member', isOrgAdmin: false), isFalse);
    });

    test('CallState copyWith clears nullable fields explicitly', () {
      const s = CallState(callId: 'k', screenSharerId: 'u');
      expect(s.copyWith().screenSharerId, 'u');
      expect(s.copyWith(screenSharerId: null).screenSharerId, isNull);
      expect(s.copyWith(screenSharerId: null).callId, 'k');
    });
  });

  group('call log text', () {
    final en = _load('en');
    String Function(String, [Map<String, Object?>]) tr(String code) {
      final x = Translations(code, _load(code), en);
      return (k, [a = const {}]) => x.t(k, a);
    }

    test('English labels', () {
      final t = tr('en');
      const ended = CallSummary(callId: 'k', mode: 'sfu', video: false, status: 'ended', durationSec: 200, recorded: true);
      expect(callLabel(ended, true, t), 'Voice call · 3 minutes 20 seconds');
      const missed = CallSummary(callId: 'k', mode: 'p2p', video: true, status: 'missed', durationSec: 0, recorded: false);
      expect(callLabel(missed, false, t), 'Missed video call');
      expect(callLabel(missed, true, t), 'Video call, no answer');
      expect(formatDuration(1, t), '1 second');
      expect(formatDuration(3600, t), '1 hour');
      expect(formatDuration(3660, t), '1 hour 1 minute');
    });

    test('preview of a call message', () {
      final t = tr('en');
      final m = Message.fromJson(_message({
        'type': 'call',
        'call': {'callId': 'k', 'mode': 'p2p', 'video': false, 'status': 'missed', 'durationSec': 0, 'recorded': false},
      }));
      expect(messagePreview(m, t, me: 'b'), '📞 Missed voice call');
      expect(messagePreview(m, t, me: 'a'), '📞 Voice call, no answer');
    });

    test('every locale renders the labels (no raw keys)', () {
      for (final code in ['ku', 'ar', 'tr', 'en']) {
        final t = tr(code);
        for (final n in [0, 1, 2, 5, 11, 100]) {
          final text = callLabel(CallSummary(callId: 'k', mode: 'sfu', video: true, status: 'ended', durationSec: n * 61, recorded: false), false, t);
          expect(text, isNot(contains('call.log')), reason: '$code $n');
          expect(text, isNot(contains('units.')), reason: '$code $n');
        }
      }
    });

    test('clock', () {
      expect(callClock(65), '01:05');
      expect(callClock(3725), '1:02:05');
    });
  });

  group('translations for calls', () {
    Set<String> keys(Map<String, dynamic> m, [String p = '']) => {
          for (final e in m.entries)
            if (e.value is Map<String, dynamic>) ...keys(e.value as Map<String, dynamic>, '$p${e.key}.') else '$p${e.key}'.replaceFirst(RegExp(r'_(zero|one|two|few|many|other)$'), ''),
        };

    test('every locale has the call, recording-notice, unit and error strings', () {
      final en = _load('en');
      for (final code in ['ku', 'ar', 'tr']) {
        final l = _load(code);
        for (final section in ['call', 'recordingNotice', 'units', 'errors']) {
          final want = keys(en[section] as Map<String, dynamic>);
          final have = keys(l[section] as Map<String, dynamic>);
          expect(want.difference(have), isEmpty, reason: '$code.$section');
        }
      }
    });

    test('Arabic has six plural forms for participants', () {
      final call = _load('ar')['call'] as Map<String, dynamic>;
      for (final f in ['zero', 'one', 'two', 'few', 'many', 'other']) {
        expect(call['participants_$f'], isA<String>(), reason: f);
      }
    });
  });
}
