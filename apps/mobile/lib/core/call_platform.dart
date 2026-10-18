import 'dart:async';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_webrtc/flutter_webrtc.dart';

/// Platform glue for long calls:
/// - Android: a foreground service (`CallService.kt`) of type phoneCall|microphone (+camera
///   for video, +mediaProjection while sharing the screen) keeps the call alive in the
///   background, as Android 14+ requires.
/// - iOS: the audio session for voice chat (the `audio` + `voip` background modes are in
///   Info.plist). LiveKit configures the session itself for SFU calls.
class CallPlatform {
  CallPlatform._();

  static const _channel = MethodChannel('messenger/call_service');
  static bool _running = false;

  /// Phone screen sharing: Android only in this version (iOS needs a Broadcast Upload
  /// Extension, planned for phase 6).
  static bool get canShareScreen => !kIsWeb && Platform.isAndroid;

  /// Starts (or updates) the call's foreground service / audio session.
  static Future<void> start({required String title, required String text, required bool video, bool screen = false, bool manageIosAudio = true}) async {
    if (kIsWeb) return;
    try {
      if (Platform.isAndroid) {
        final wasRunning = await _channel.invokeMethod<bool>('start', {'title': title, 'text': text, 'video': video, 'screen': screen});
        // A fresh service reaches startForeground() asynchronously; MediaProjection needs it first.
        if (screen && wasRunning != true) await Future<void>.delayed(const Duration(milliseconds: 400));
        _running = true;
      } else if (Platform.isIOS && !_running) {
        _running = true;
        if (!manageIosAudio) return;
        await Helper.setAppleAudioConfiguration(AppleAudioConfiguration(
          appleAudioCategory: AppleAudioCategory.playAndRecord,
          appleAudioCategoryOptions: {AppleAudioCategoryOption.allowBluetooth, AppleAudioCategoryOption.allowBluetoothA2DP},
          appleAudioMode: video ? AppleAudioMode.videoChat : AppleAudioMode.voiceChat,
        ));
      }
    } catch (e) {
      debugPrint('call service start failed: $e');
    }
  }

  static Future<void> stop() async {
    if (kIsWeb || !_running) return;
    _running = false;
    try {
      if (Platform.isAndroid) await _channel.invokeMethod<void>('stop');
    } catch (e) {
      debugPrint('call service stop failed: $e');
    }
  }

  /// Asks for the MediaProjection consent (Android). False when the user cancels.
  static Future<bool> requestScreenCapture() async {
    if (!canShareScreen) return false;
    try {
      return await Helper.requestCapturePermission();
    } catch (_) {
      return false;
    }
  }
}
