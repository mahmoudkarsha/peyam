import 'dart:async';

import 'package:flutter_callkit_incoming/entities/entities.dart';
import 'package:flutter_callkit_incoming/flutter_callkit_incoming.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/services/call_texts.dart';

/// What the person did on the phone's own screen of an incoming call.
typedef SystemCallAction = ({String callId, bool isAccept});

/// The phone's own screen of an incoming call: full screen over the lock screen
/// on Android, CallKit on iPhone.
abstract interface class SystemCalls {
  /// Answers and rejections.
  Stream<SystemCallAction> get actions;

  /// Calls that were answered there while the app wasn't running.
  Future<List<String>> answered();

  /// Rings.
  Future<void> ring({
    required String callId,
    required String name,
    required bool video,
    required bool recorded,
  });

  /// Stops ringing, and forgets the call.
  Future<void> end(String callId);

  /// Forgets every call.
  Future<void> endAll();

  /// Asks for the full screen over the lock screen, where Android wants that.
  Future<void> askFullScreen();
}

/// [SystemCalls] with `flutter_callkit_incoming`.
class CallKitSystemCalls implements SystemCalls {
  /// With the texts of the buttons.
  CallKitSystemCalls(this._texts);

  final CallTexts Function() _texts;

  /// Calls that the app itself ends there: their end isn't the person's doing.
  final _own = <String>{};

  @override
  Stream<SystemCallAction> get actions => FlutterCallkitIncoming.onEvent
      .map(
        (event) => switch (event) {
          CallEventActionCallAccept(:final callKitParams) => (
            callId: callKitParams.id,
            isAccept: true,
          ),
          CallEventActionCallDecline(:final callKitParams) => (
            callId: callKitParams.id,
            isAccept: false,
          ),
          // Hung up on the phone's screen.
          CallEventActionCallEnded(:final callKitParams)
              when !_own.remove(callKitParams.id) =>
            (callId: callKitParams.id, isAccept: false),
          _ => null,
        },
      )
      .where((action) => action != null)
      .cast<SystemCallAction>()
      .handleError((Object _) {});

  /// Every call of the plugin fails quietly: the app's own screen stays.
  Future<T?> _try<T>(Future<T> Function() run) async {
    try {
      return await run();
    } on Exception {
      return null;
    }
  }

  @override
  Future<List<String>> answered() async => [
    for (final call
        in await _try(FlutterCallkitIncoming.activeCalls) ??
            const <CallKitParams>[])
      if (call.isAccepted) call.id,
  ];

  @override
  Future<void> ring({
    required String callId,
    required String name,
    required bool video,
    required bool recorded,
  }) async {
    final texts = _texts();
    await _try(
      () => FlutterCallkitIncoming.showCallkitIncoming(
        CallKitParams(
          id: callId,
          nameCaller: name,
          // That it is recorded is said before the person answers.
          handle: [
            video ? texts.video : texts.voice,
            if (recorded) texts.recorded,
          ].join(' · '),
          type: video ? 1 : 0,
          duration: 45000,
          missedCallNotification: const NotificationParams(
            showNotification: false,
          ),
          android: AndroidParams(
            textAccept: texts.accept,
            textDecline: texts.decline,
            isCustomNotification: true,
            isShowFullLockedScreen: true,
            incomingCallNotificationChannelName: texts.channel,
            missedCallNotificationChannelName: texts.missed,
          ),
          ios: IOSParams(
            handleType: 'generic',
            supportsVideo: true,
            audioSessionMode: video ? 'videoChat' : 'voiceChat',
          ),
        ),
      ),
    );
  }

  @override
  Future<void> end(String callId) {
    _own.add(callId);
    return _try(() => FlutterCallkitIncoming.endCall(callId));
  }

  @override
  Future<void> endAll() => _try(() async {
    _own.addAll([
      for (final call in await FlutterCallkitIncoming.activeCalls()) call.id,
    ]);
    await FlutterCallkitIncoming.endAllCalls();
  });

  @override
  Future<void> askFullScreen() => _try(() async {
    if (!await FlutterCallkitIncoming.canUseFullScreenIntent()) {
      await FlutterCallkitIncoming.requestFullIntentPermission();
    }
  });
}

/// The phone's call screen; tests override it.
final systemCallsProvider = Provider<SystemCalls>(
  (ref) => CallKitSystemCalls(ref.watch(callTextsProvider)),
);
