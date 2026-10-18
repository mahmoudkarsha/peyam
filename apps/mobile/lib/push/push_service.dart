import 'dart:async';
import 'dart:io';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_callkit_incoming/entities/entities.dart';
import 'package:flutter_callkit_incoming/flutter_callkit_incoming.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../state/calls.dart';
import '../state/session.dart';

/// Push data types (apps/server/src/worker/processors.ts):
/// - `call`: 1:1 P2P ring; `sfu-call`: SFU ring (1:1 recorded calls and small groups);
///   `call-ended`: stop ringing. These show/close the native incoming-call UI.
/// - `call-started`: a big group started a call (normal notification; tap opens the chat).
/// - `message`: tap opens the chat. `recording-notice`: tap opens the recording notice.
bool isRingPush(Map<String, dynamic> data) => data['type'] == 'call' || data['type'] == 'sfu-call';

/// Shows the native incoming-call UI for a `call` / `sfu-call` data push.
Future<void> showIncomingCall(Map<String, dynamic> data) async {
  await FlutterCallkitIncoming.showCallkitIncoming(CallKitParams(
    id: data['callId'].toString(),
    nameCaller: data['callerName']?.toString() ?? 'Messenger',
    appName: 'Messenger',
    handle: data['video'] == '1' ? 'Video' : 'Voice',
    type: data['video'] == '1' ? 1 : 0,
    duration: 45000,
    extra: Map<String, dynamic>.from(data),
    android: const AndroidParams(
      isCustomNotification: true,
      isShowLogo: false,
      backgroundColor: '#101828',
      actionColor: '#2451d6',
      incomingCallNotificationChannelName: 'Calls',
      isShowFullLockedScreen: true,
      textAccept: 'Accept',
      textDecline: 'Decline',
    ),
    ios: const IOSParams(handleType: 'generic', supportsVideo: true, audioSessionMode: 'voiceChat'),
  ));
}

/// Background isolate handler (must be top-level).
@pragma('vm:entry-point')
Future<void> firebaseBackgroundHandler(RemoteMessage message) async {
  await Firebase.initializeApp();
  final data = message.data;
  if (isRingPush(data)) await showIncomingCall(data);
  if (data['type'] == 'call-ended') await FlutterCallkitIncoming.endCall(data['callId'].toString());
}

/// FCM + CallKit integration. Fully optional: if the app was built without Firebase
/// config (google-services.json / GoogleService-Info.plist), push is simply disabled.
class PushService {
  PushService(this._container);

  final ProviderContainer _container;
  bool enabled = false;
  String? _token;

  /// Navigation requests from notification taps (conversation id).
  final openConversation = StreamController<String>.broadcast();

  /// Call accepted from the native UI (the push payload, with `callId`).
  final acceptedCall = StreamController<Map<String, dynamic>>.broadcast();

  /// The recording-notice push was tapped.
  final openRecordingNotice = StreamController<Map<String, dynamic>>.broadcast();

  Future<void> init() async {
    try {
      await Firebase.initializeApp();
      enabled = true;
    } catch (e) {
      debugPrint('Push disabled (no Firebase config): $e');
    }

    FlutterCallkitIncoming.onEvent.listen((event) async {
      if (event is CallEventActionCallAccept) {
        final extra = Map<String, dynamic>.from(event.callKitParams.extra ?? {});
        acceptedCall.add({...extra, 'callId': extra['callId']?.toString() ?? event.callKitParams.id});
      } else if (event is CallEventActionCallDecline) {
        await _declineWhenConnected(event.callKitParams.id);
      }
    });

    if (!enabled) return;
    FirebaseMessaging.onBackgroundMessage(firebaseBackgroundHandler);
    await FirebaseMessaging.instance.requestPermission(alert: true, badge: true, sound: true);

    FirebaseMessaging.onMessage.listen((m) {
      // Foreground: the socket delivers messages and calls; only show the native call UI
      // if the socket is not connected yet.
      if (isRingPush(m.data) && _container.read(callProvider).status == CallStatus.idle) {
        unawaited(showIncomingCall(m.data));
      }
    });
    FirebaseMessaging.onMessageOpenedApp.listen((m) => _opened(m.data));
    final initial = await FirebaseMessaging.instance.getInitialMessage();
    if (initial != null) _opened(initial.data);

    FirebaseMessaging.instance.onTokenRefresh.listen((t) => unawaited(_register(t)));
  }

  void _opened(Map<String, dynamic> data) {
    final id = data['conversationId']?.toString();
    switch (data['type']) {
      case 'message':
      case 'call-started':
        if (id != null) openConversation.add(id);
      case 'recording-notice':
        openRecordingNotice.add(data);
    }
  }

  /// Called after sign-in: registers this device for push.
  Future<void> registerDevice() async {
    if (!enabled) return;
    try {
      final t = await FirebaseMessaging.instance.getToken();
      if (t != null) await _register(t);
    } catch (e) {
      debugPrint('FCM token error: $e');
    }
  }

  Future<void> _register(String token) async {
    _token = token;
    final api = _container.read(sessionProvider).api;
    if (api == null || _container.read(sessionProvider).status != SessionStatus.authenticated) return;
    await api.post<dynamic>('/push/devices', body: {'token': token, 'platform': Platform.isIOS ? 'ios' : 'android'});
  }

  /// Called before sign-out.
  Future<void> unregisterDevice() async {
    final api = _container.read(sessionProvider).api;
    if (!enabled || _token == null || api == null) return;
    try {
      await api.delete<dynamic>('/push/devices', body: {'token': _token});
    } catch (_) {}
  }

  Future<void> _declineWhenConnected(String callId) async {
    for (var i = 0; i < 20; i++) {
      final calls = _container.read(callProvider.notifier);
      if (_container.read(callProvider).callId == callId) {
        calls.reject();
        return;
      }
      await Future<void>.delayed(const Duration(milliseconds: 500));
    }
  }
}
