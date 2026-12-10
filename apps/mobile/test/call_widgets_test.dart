import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:messenger_mobile/core/i18n.dart';
import 'package:messenger_mobile/core/models.dart';
import 'package:messenger_mobile/state/session.dart';
import 'package:messenger_mobile/ui/call_screen.dart';
import 'package:messenger_mobile/ui/chat_screen.dart';
import 'package:messenger_mobile/ui/theme.dart';

Map<String, dynamic> _load(String code) => jsonDecode(File('assets/locales/$code.json').readAsStringSync()) as Map<String, dynamic>;

final _tr = Translations('en', _load('en'), _load('en'));

class _Session extends SessionController {
  @override
  SessionState build() => const SessionState(status: SessionStatus.anonymous);
}

class _Notice extends RecordingNoticeController {
  _Notice(this.initial);
  final RecordingNotice? initial;
  int acks = 0;
  @override
  RecordingNotice? build() => initial;
  @override
  Future<void> acknowledge() async {
    acks++;
    state = null;
  }
}

Widget _app(Widget child, {List<dynamic> overrides = const []}) => ProviderScope(
      overrides: [
        sessionProvider.overrideWith(_Session.new),
        tProvider.overrideWithValue((k, [a = const {}]) => _tr.t(k, a)),
        ...overrides.cast(),
      ],
      child: MaterialApp(theme: buildTheme(Brightness.light), home: Scaffold(body: child)),
    );

Message _call(String status, {bool video = false, bool recorded = false, int duration = 0}) => Message(
      id: 'm1',
      uid: 'u1',
      conversationId: 'c1',
      seq: 1,
      senderId: 'other',
      type: 'call',
      call: CallSummary(callId: 'k', mode: 'sfu', video: video, status: status, durationSec: duration, recorded: recorded),
      createdAt: DateTime(2026, 10, 18, 9, 30),
      updatedAt: DateTime(2026, 10, 18, 9, 30),
    );

void main() {
  testWidgets('call bubble: ended with duration and recorded label', (tester) async {
    await tester.pumpWidget(_app(CallLogBubble(m: _call('ended', recorded: true, duration: 65), isMe: false)));
    expect(find.text('Voice call · 1 minute 5 seconds'), findsOneWidget);
    expect(find.text('Recorded'), findsOneWidget);
    expect(find.text('09:30'), findsOneWidget);
  });

  testWidgets('call bubble: missed video call', (tester) async {
    await tester.pumpWidget(_app(CallLogBubble(m: _call('missed', video: true), isMe: false)));
    expect(find.text('Missed video call'), findsOneWidget);
    expect(find.text('Recorded'), findsNothing);
    expect(find.byIcon(LucideIcons.phoneMissed), findsOneWidget);
  });

  testWidgets('join banner shows participants and the recorded hint', (tester) async {
    const call = ActiveCall(callId: 'k', conversationId: 'c', participantIds: ['a', 'b', 'c'], recorded: true);
    await tester.pumpWidget(_app(const JoinCallBanner(call: call, recordCalls: false, enabled: true)));
    expect(find.text('Call in progress'), findsOneWidget);
    expect(find.text('3 participants · Calls are recorded'), findsOneWidget);
    expect(find.widgetWithText(FilledButton, 'Join'), findsOneWidget);
  });

  testWidgets('recording notice must be acknowledged', (tester) async {
    final notice = _Notice(const RecordingNotice(recordCalls: true, changedAt: '2026-10-18T09:00:00.000Z'));
    await tester.pumpWidget(_app(const RecordingNoticeLayer(), overrides: [recordingNoticeProvider.overrideWith(() => notice)]));
    expect(find.text('Calls are now recorded'), findsOneWidget);
    // The barrier does not dismiss it.
    await tester.tapAt(const Offset(5, 5));
    await tester.pump();
    expect(find.text('Calls are now recorded'), findsOneWidget);
    await tester.tap(find.byKey(const Key('ack-recording-notice')));
    await tester.pump();
    expect(notice.acks, 1);
    expect(find.text('Calls are now recorded'), findsNothing);
  });

  testWidgets('no recording notice: nothing shown', (tester) async {
    await tester.pumpWidget(_app(const RecordingNoticeLayer(), overrides: [recordingNoticeProvider.overrideWith(() => _Notice(null))]));
    expect(find.byKey(const Key('ack-recording-notice')), findsNothing);
  });
}
