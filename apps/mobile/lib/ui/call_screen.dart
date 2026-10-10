import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_webrtc/flutter_webrtc.dart';

import '../state/calls.dart';
import '../state/chat.dart';
import '../state/session.dart';
import 'common.dart';

/// Full-screen call UI, shown above the app whenever a call is not idle.
class CallOverlay extends ConsumerStatefulWidget {
  const CallOverlay({super.key});
  @override
  ConsumerState<CallOverlay> createState() => _CallOverlayState();
}

class _CallOverlayState extends ConsumerState<CallOverlay> {
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (ref.read(callProvider).status == CallStatus.active && mounted) setState(() {});
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final t = ref.watch(tProvider);
    final c = ref.watch(callProvider);
    if (c.status == CallStatus.idle) return const SizedBox.shrink();
    final calls = ref.read(callProvider.notifier);
    final peer = ref.watch(chatProvider.select((s) => c.peerUserId == null ? null : s.members[c.peerUserId]));
    final name = peer?.name ?? t('chat.unknownUser');
    final hasRemoteVideo = c.video && calls.remote?.getVideoTracks().isNotEmpty == true;

    String stateText;
    switch (c.status) {
      case CallStatus.incoming:
        stateText = c.video ? t('call.incomingVideo') : t('call.incomingVoice');
      case CallStatus.outgoing:
        stateText = t('call.ringing');
      case CallStatus.connecting:
        stateText = t('call.connecting');
      default:
        final secs = c.startedAt == null ? 0 : DateTime.now().difference(c.startedAt!).inSeconds;
        stateText = '${(secs ~/ 60).toString().padLeft(2, '0')}:${(secs % 60).toString().padLeft(2, '0')}';
    }

    Widget btn(IconData icon, VoidCallback onTap, {Color? bg, Color fg = Colors.white, String? label}) => Column(mainAxisSize: MainAxisSize.min, children: [
          RawMaterialButton(
            onPressed: onTap,
            shape: const CircleBorder(),
            fillColor: bg ?? Colors.white.withValues(alpha: 0.15),
            constraints: const BoxConstraints.tightFor(width: 62, height: 62),
            child: Icon(icon, color: fg, size: 28),
          ),
          if (label != null) Padding(padding: const EdgeInsets.only(top: 6), child: Text(label, style: const TextStyle(color: Colors.white70, fontSize: 12))),
        ]);

    return Material(
      color: const Color(0xFF0B1120),
      child: SafeArea(
        child: Stack(children: [
          if (hasRemoteVideo) Positioned.fill(child: RTCVideoView(calls.remoteRenderer, objectFit: RTCVideoViewObjectFit.RTCVideoViewObjectFitContain)),
          if (!hasRemoteVideo)
            Center(
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                Avatar(name: name, url: peer?.image, seed: c.peerUserId, size: 120),
                const SizedBox(height: 16),
                Text(name, style: const TextStyle(color: Colors.white, fontSize: 24, fontWeight: FontWeight.w700)),
                const SizedBox(height: 6),
                Text(stateText, style: const TextStyle(color: Color(0xFF94A3B8))),
              ]),
            ),
          if (hasRemoteVideo)
            PositionedDirectional(
              top: 16,
              start: 16,
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(name, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700)),
                Text(stateText, style: const TextStyle(color: Color(0xFF94A3B8))),
              ]),
            ),
          if (c.video && calls.local != null && !c.cameraOff && c.status != CallStatus.incoming)
            PositionedDirectional(
              end: 16,
              bottom: 130,
              width: 110,
              height: 160,
              child: ClipRRect(
                borderRadius: BorderRadius.circular(12),
                child: RTCVideoView(calls.localRenderer, mirror: true, objectFit: RTCVideoViewObjectFit.RTCVideoViewObjectFitCover),
              ),
            ),
          Positioned(
            left: 0,
            right: 0,
            bottom: 24,
            child: c.status == CallStatus.incoming
                ? Row(mainAxisAlignment: MainAxisAlignment.spaceEvenly, children: [
                    btn(Icons.call_end, calls.reject, bg: const Color(0xFFDC2626), label: t('call.decline')),
                    btn(c.video ? Icons.videocam : Icons.call, calls.accept, bg: const Color(0xFF16A34A), label: t('call.accept')),
                  ])
                : Row(mainAxisAlignment: MainAxisAlignment.spaceEvenly, children: [
                    btn(c.muted ? Icons.mic_off : Icons.mic, calls.toggleMute, bg: c.muted ? Colors.white : null, fg: c.muted ? Colors.black : Colors.white),
                    if (c.video) btn(c.cameraOff ? Icons.videocam_off : Icons.videocam, calls.toggleCamera, bg: c.cameraOff ? Colors.white : null, fg: c.cameraOff ? Colors.black : Colors.white),
                    if (c.video) btn(Icons.cameraswitch_outlined, calls.switchCamera),
                    if (!c.video) btn(c.speaker ? Icons.volume_up : Icons.hearing, calls.toggleSpeaker, bg: c.speaker ? Colors.white : null, fg: c.speaker ? Colors.black : Colors.white),
                    btn(Icons.call_end, calls.hangup, bg: const Color(0xFFDC2626)),
                  ]),
          ),
        ]),
      ),
    );
  }
}
