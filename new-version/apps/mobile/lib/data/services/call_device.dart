import 'dart:io';

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_webrtc/flutter_webrtc.dart' as rtc;
import 'package:just_audio/just_audio.dart';
import 'package:mobile/data/services/call_texts.dart';
import 'package:permission_handler/permission_handler.dart';

/// Which ringing is heard.
enum RingTone {
  /// A call comes.
  incoming,

  /// The other one is rung.
  outgoing,
}

/// What a call needs of the phone besides the media.
abstract interface class CallDevice {
  /// Makes the channel that notifications of messages arrive in (Android).
  Future<void> prepare();

  /// Asks when it isn't allowed yet.
  Future<bool> askMicrophone();

  /// Asks when it isn't allowed yet.
  Future<bool> askCamera();

  /// Only Android shares its screen.
  bool get canShareScreen;

  /// The system's question before the screen is shared.
  Future<bool> askScreenCapture();

  /// Keeps the call alive in the background, keeps the screen on, and with
  /// [atEar] lets the sensor switch it off. Called again when something changes.
  Future<void> inCall({
    required bool video,
    required bool sharing,
    required bool recorded,
    required bool atEar,
  });

  /// Everything of [inCall] ends.
  Future<void> callOver();

  /// Rings, or with null is quiet.
  Future<void> ring(RingTone? tone);
}

/// [CallDevice] over the app's own Android and iOS code
/// (`CallService.kt`, `AppDelegate.swift`). A failure there never ends a call.
class PhoneCallDevice implements CallDevice {
  /// With the texts of the ongoing notification.
  PhoneCallDevice(this._texts);

  final CallTexts Function() _texts;
  static const _channel = MethodChannel('app/call');
  AudioPlayer? _player;
  RingTone? _tone;

  @override
  Future<void> prepare() =>
      _invoke('messagesChannel', {'channel': _texts().messages});

  @override
  Future<bool> askMicrophone() async {
    final granted = (await Permission.microphone.request()).isGranted;
    // For headsets over Bluetooth; without it the call goes on.
    if (granted && Platform.isAndroid) {
      await Permission.bluetoothConnect.request();
    }
    return granted;
  }

  @override
  Future<bool> askCamera() async =>
      (await Permission.camera.request()).isGranted;

  @override
  bool get canShareScreen => Platform.isAndroid;

  @override
  Future<bool> askScreenCapture() async {
    if (!canShareScreen) return false;
    try {
      return await rtc.Helper.requestCapturePermission();
    } on Exception {
      return false;
    }
  }

  Future<void> _invoke(String method, [Map<String, Object?>? values]) async {
    try {
      await _channel.invokeMethod<void>(method, values);
    } on PlatformException {
      // The call goes on without it.
    } on MissingPluginException {
      // No phone below, as in a test.
    }
  }

  @override
  Future<void> inCall({
    required bool video,
    required bool sharing,
    required bool recorded,
    required bool atEar,
  }) {
    final texts = _texts();
    return _invoke('inCall', {
      'channel': texts.channel,
      'title': texts.ongoing,
      // That it is recorded stays visible outside the app too.
      'text': [
        video ? texts.video : texts.voice,
        if (recorded) texts.recorded,
        if (sharing) texts.sharing,
      ].join(' · '),
      'video': video,
      'screen': sharing,
      'atEar': atEar,
    });
  }

  @override
  Future<void> callOver() => _invoke('callOver');

  @override
  Future<void> ring(RingTone? tone) async {
    if (tone == _tone) return;
    _tone = tone;
    try {
      await _player?.stop();
      if (tone == null) return;
      final player = _player ??= AudioPlayer();
      await player.setAsset(
        tone == RingTone.incoming
            ? 'assets/sounds/ring.mp3'
            : 'assets/sounds/ringback.mp3',
      );
      await player.setLoopMode(LoopMode.one);
      // `play` completes when the sound is stopped.
      player.play().ignore();
    } on Exception {
      // Silent, but the call is on the screen.
    }
  }
}

/// The phone; tests override it.
final callDeviceProvider = Provider<CallDevice>(
  (ref) => PhoneCallDevice(ref.watch(callTextsProvider)),
);
