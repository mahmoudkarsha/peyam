import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_webrtc/flutter_webrtc.dart';
import 'package:livekit_client/livekit_client.dart' as lk;
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../core/call_platform.dart';
import '../state/calls.dart';
import '../state/chat.dart';
import '../state/session.dart';
import 'common.dart';
import 'theme.dart';

/// "03:25" / "1:02:09".
String callClock(int seconds) {
  final h = seconds ~/ 3600;
  final m = (seconds % 3600) ~/ 60;
  final s = seconds % 60;
  String two(int v) => v.toString().padLeft(2, '0');
  return h > 0 ? '$h:${two(m)}:${two(s)}' : '${two(m)}:${two(s)}';
}

/// The call shrunk to a bar so the app can be used during it (the web's "Minimise").
final callMinimizedProvider = NotifierProvider<_CallMinimized, bool>(_CallMinimized.new);

class _CallMinimized extends Notifier<bool> {
  @override
  bool build() => false;
  void set(bool v) => state = v;
}

bool _canMinimize(CallStatus s) => s == CallStatus.outgoing || s == CallStatus.connecting || s == CallStatus.active;

/// Full-screen call UI, shown above the app whenever a call is not idle. It hosts its own
/// Navigator so sheets and confirmations work above the app's router. Minimised, it is a bar
/// at the top and the app stays usable below it.
class CallOverlay extends ConsumerWidget {
  const CallOverlay({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final status = ref.watch(callProvider.select((c) => c.status));
    ref.listen(callProvider.select((c) => c.status), (_, next) {
      if (!_canMinimize(next)) ref.read(callMinimizedProvider.notifier).set(false);
    });
    if (status == CallStatus.idle) return const SizedBox.shrink();
    if (ref.watch(callMinimizedProvider) && _canMinimize(status)) return const _MiniCallBar();
    return HeroControllerScope.none(
      child: Navigator(
        onGenerateRoute: (_) => PageRouteBuilder<void>(
          opaque: true,
          transitionDuration: Duration.zero,
          pageBuilder: (_, _, _) => const _CallScreen(),
        ),
      ),
    );
  }
}

class _MiniCallBar extends ConsumerStatefulWidget {
  const _MiniCallBar();
  @override
  ConsumerState<_MiniCallBar> createState() => _MiniCallBarState();
}

class _MiniCallBarState extends ConsumerState<_MiniCallBar> {
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(seconds: 1), (_) => mounted ? setState(() {}) : null);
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
    final me = ref.watch(sessionProvider.select((s) => s.me?.userId ?? ''));
    final conv = ref.watch(chatProvider.select((s) => c.conversationId == null ? null : s.conversations[c.conversationId]));
    final members = ref.watch(chatProvider.select((s) => s.members));
    final title = conv == null ? t('call.title') : conversationTitle(conv, me, members, t);
    final secs = c.startedAt == null || c.status != CallStatus.active ? 0 : DateTime.now().difference(c.startedAt!).inSeconds;
    final state = switch (c.status) {
      CallStatus.outgoing => t('call.ringing'),
      CallStatus.connecting => t('call.connecting'),
      _ => callClock(secs),
    };
    void expand() => ref.read(callMinimizedProvider.notifier).set(false);
    return Align(
      alignment: Alignment.topCenter,
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(10, 6, 10, 0),
          child: Material(
            key: const Key('call-mini'),
            color: CallColors.surface,
            elevation: 8,
            shadowColor: Colors.black54,
            shape: const StadiumBorder(),
            child: InkWell(
              customBorder: const StadiumBorder(),
              onTap: expand,
              child: Padding(
                padding: const EdgeInsetsDirectional.fromSTEB(14, 6, 6, 6),
                child: Row(mainAxisSize: MainAxisSize.min, children: [
                  Icon(c.video ? LucideIcons.video : LucideIcons.phone, size: 18, color: CallColors.success),
                  const SizedBox(width: 10),
                  ConstrainedBox(
                    constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * 0.45),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
                      Text(title, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(color: CallColors.text, fontWeight: FontWeight.w600, fontSize: 14)),
                      Text(state, style: const TextStyle(color: CallColors.muted, fontSize: 12, fontFeatures: [FontFeature.tabularFigures()])),
                    ]),
                  ),
                  if (c.recording) ...[
                    const SizedBox(width: 8),
                    const Icon(Icons.fiber_manual_record, size: 12, color: CallColors.danger),
                  ],
                  const SizedBox(width: 8),
                  IconButton(
                    tooltip: t('call.minimize'),
                    onPressed: expand,
                    icon: const Icon(LucideIcons.maximize2, size: 18, color: CallColors.text),
                  ),
                  IconButton(
                    key: const Key('call-mini-hangup'),
                    tooltip: t('call.hangup'),
                    style: IconButton.styleFrom(backgroundColor: CallColors.danger),
                    onPressed: ref.read(callProvider.notifier).hangup,
                    icon: const Icon(LucideIcons.phoneOff, size: 18, color: Colors.white),
                  ),
                ]),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _CallScreen extends ConsumerStatefulWidget {
  const _CallScreen();
  @override
  ConsumerState<_CallScreen> createState() => _CallScreenState();
}

class _CallScreenState extends ConsumerState<_CallScreen> {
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
    final c = ref.watch(callProvider);
    final Widget body = switch (c.status) {
      CallStatus.idle => const SizedBox.shrink(),
      CallStatus.incoming => const _IncomingView(),
      CallStatus.prejoin => const _PreJoinView(),
      _ => c.isGroup ? const _GroupCallView() : const _OneToOneView(),
    };
    final t = ref.watch(tProvider);
    return Material(
      color: CallColors.background,
      child: SafeArea(
        child: Stack(children: [
          Positioned.fill(child: body),
          if (_canMinimize(c.status))
            PositionedDirectional(
              top: 4,
              start: 4,
              child: IconButton(
                key: const Key('call-minimize'),
                tooltip: t('call.minimize'),
                onPressed: () => ref.read(callMinimizedProvider.notifier).set(true),
                icon: const Icon(LucideIcons.minimize2, color: CallColors.text, size: 20),
              ),
            ),
        ]),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------

class _CallButton extends StatelessWidget {
  const _CallButton({required this.icon, required this.onTap, required this.label, this.bg, this.active = false, this.showLabel = false});
  final IconData icon;
  final VoidCallback? onTap;
  final String label;
  final Color? bg;

  /// Toggled on (white button).
  final bool active;
  final bool showLabel;

  @override
  Widget build(BuildContext context) {
    final disabled = onTap == null;
    return Semantics(
      button: true,
      label: label,
      child: Column(mainAxisSize: MainAxisSize.min, children: [
        RawMaterialButton(
          onPressed: onTap,
          shape: const CircleBorder(),
          fillColor: bg ?? (active ? Colors.white : Colors.white.withValues(alpha: disabled ? 0.06 : 0.15)),
          constraints: const BoxConstraints.tightFor(width: 56, height: 56),
          child: Icon(icon, color: active ? CallColors.background : Colors.white.withValues(alpha: disabled ? 0.4 : 1), size: 26),
        ),
        if (showLabel) Padding(padding: const EdgeInsets.only(top: 6), child: Text(label, style: const TextStyle(color: Colors.white70, fontSize: 12))),
      ]),
    );
  }
}

/// "Recording" badge. Always visible while the call is recorded: it cannot be hidden.
class _RecordingBadge extends ConsumerWidget {
  const _RecordingBadge();
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = ref.watch(tProvider);
    return Semantics(
      label: t('call.recordingNotice'),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
        decoration: BoxDecoration(color: CallColors.danger, borderRadius: BorderRadius.circular(12)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          const Icon(Icons.fiber_manual_record, size: 12, color: Colors.white),
          const SizedBox(width: 4),
          Text(t('call.recordingActive'), style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w600)),
        ]),
      ),
    );
  }
}

/// Shown to the sharer: sharing is always clearly marked.
class _SharingBanner extends ConsumerWidget {
  const _SharingBanner();
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = ref.watch(tProvider);
    if (!ref.watch(callProvider.select((c) => c.sharing))) return const SizedBox.shrink();
    return Container(
      margin: const EdgeInsets.fromLTRB(12, 0, 12, 8),
      padding: const EdgeInsetsDirectional.fromSTEB(12, 6, 6, 6),
      decoration: BoxDecoration(color: CallColors.primaryDeep, borderRadius: BorderRadius.circular(10)),
      child: Row(children: [
        const Icon(Icons.screen_share_outlined, color: Colors.white, size: 18),
        const SizedBox(width: 8),
        Expanded(child: Text(t('call.youAreSharing'), style: const TextStyle(color: Colors.white, fontSize: 13))),
        TextButton(
          onPressed: () => _run(context, ref, ref.read(callProvider.notifier).toggleScreen()),
          style: TextButton.styleFrom(foregroundColor: Colors.white, backgroundColor: CallColors.danger),
          child: Text(t('call.stopShare')),
        ),
      ]),
    );
  }
}

Future<void> _run(BuildContext context, WidgetRef ref, Future<void> action) async {
  try {
    await action;
  } catch (e) {
    if (context.mounted) showError(context, e, ref.read(tProvider));
  }
}

/// Share Screen: Android only (iOS needs a Broadcast Upload Extension, phase 6), and only
/// when the org allows it.
Widget? _shareButton(BuildContext context, WidgetRef ref, {required bool disabled}) {
  final t = ref.read(tProvider);
  final allowed = ref.watch(sessionProvider.select((s) => s.me?.active?.settings.allowScreenShare ?? false));
  final sharing = ref.watch(callProvider.select((c) => c.sharing));
  if (!CallPlatform.canShareScreen || !allowed) return null;
  return _CallButton(
    icon: sharing ? Icons.stop_screen_share_outlined : Icons.screen_share_outlined,
    label: disabled ? t('call.shareUnavailable') : (sharing ? t('call.stopShare') : t('call.shareScreen')),
    active: sharing,
    onTap: disabled ? null : () => _run(context, ref, ref.read(callProvider.notifier).toggleScreen()),
  );
}

class _TrackView extends StatelessWidget {
  const _TrackView(this.track, {this.fit = lk.VideoViewFit.cover, this.mirror = false});
  final lk.VideoTrack track;
  final lk.VideoViewFit fit;
  final bool mirror;
  @override
  Widget build(BuildContext context) => lk.VideoTrackRenderer(
        track,
        key: ValueKey(track.sid ?? track.mediaStreamTrack.id),
        fit: fit,
        mirrorMode: mirror ? lk.VideoViewMirrorMode.mirror : lk.VideoViewMirrorMode.off,
      );
}

// ---------------------------------------------------------------------------
// Incoming / pre-join
// ---------------------------------------------------------------------------

/// Incoming ring (1:1 and group). Accepting a recorded call is consent to the notice shown here.
class _IncomingView extends ConsumerWidget {
  const _IncomingView();
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = ref.watch(tProvider);
    final c = ref.watch(callProvider);
    final calls = ref.read(callProvider.notifier);
    final me = ref.watch(sessionProvider.select((s) => s.me?.userId ?? ''));
    final caller = ref.watch(chatProvider.select((s) => c.hostId == null ? null : s.members[c.hostId]));
    final conv = ref.watch(chatProvider.select((s) => c.conversationId == null ? null : s.conversations[c.conversationId]));
    final members = ref.watch(chatProvider.select((s) => s.members));
    final callerName = caller?.name ?? t('chat.unknownUser');
    final title = c.isGroup && conv != null ? conversationTitle(conv, me, members, t) : callerName;
    final stateText = c.isGroup
        ? t(c.video ? 'call.incomingGroupVideo' : 'call.incomingGroupVoice', {'name': callerName})
        : t(c.video ? 'call.incomingVideo' : 'call.incomingVoice');

    return Column(children: [
      Expanded(
        child: Center(
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 24),
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              Avatar(name: title, url: c.isGroup ? null : caller?.image, seed: c.isGroup ? c.conversationId : c.hostId, size: 120, icon: c.isGroup ? Icons.groups_outlined : null),
              const SizedBox(height: 16),
              Text(title, textAlign: TextAlign.center, style: const TextStyle(color: Colors.white, fontSize: 24, fontWeight: FontWeight.w600)),
              const SizedBox(height: 6),
              Text(stateText, textAlign: TextAlign.center, style: const TextStyle(color: CallColors.muted)),
              if (c.recorded) ...[
                const SizedBox(height: 20),
                _RecordedNotice(text: t('call.recordedNotice')),
              ],
            ]),
          ),
        ),
      ),
      Padding(
        padding: const EdgeInsets.only(bottom: 28),
        child: Row(mainAxisAlignment: MainAxisAlignment.spaceEvenly, children: [
          _CallButton(icon: Icons.call_end, onTap: calls.reject, bg: CallColors.danger, label: t('call.decline'), showLabel: true),
          _CallButton(icon: c.video ? Icons.videocam : Icons.call, onTap: () => calls.accept(), bg: CallColors.success, label: t('call.accept'), showLabel: true),
        ]),
      ),
    ]);
  }
}

class _RecordedNotice extends StatelessWidget {
  const _RecordedNotice({required this.text});
  final String text;
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(color: CallColors.danger.withValues(alpha: 0.18), borderRadius: BorderRadius.circular(10), border: Border.all(color: CallColors.danger)),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Icon(Icons.fiber_manual_record, color: CallColors.danger, size: 16),
          const SizedBox(width: 8),
          Expanded(child: Text(text, style: const TextStyle(color: Colors.white, fontSize: 14))),
        ]),
      );
}

/// "This call is recorded" before joining: no media is published until the user continues.
class _PreJoinView extends ConsumerWidget {
  const _PreJoinView();
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = ref.watch(tProvider);
    final video = ref.watch(callProvider.select((c) => c.video));
    final calls = ref.read(callProvider.notifier);
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          const Icon(Icons.fiber_manual_record, color: CallColors.danger, size: 40),
          const SizedBox(height: 12),
          Text(t('call.prejoinTitle'), textAlign: TextAlign.center, style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w600)),
          const SizedBox(height: 10),
          Text(t('call.recordedNotice'), textAlign: TextAlign.center, style: const TextStyle(color: CallColors.soft, fontSize: 15)),
          const SizedBox(height: 24),
          Wrap(spacing: 12, runSpacing: 12, alignment: WrapAlignment.center, children: [
            OutlinedButton(
              key: const Key('prejoin-cancel'),
              onPressed: calls.hangup,
              style: OutlinedButton.styleFrom(foregroundColor: Colors.white, side: const BorderSide(color: CallColors.muted)),
              child: Text(t('common.cancel')),
            ),
            FilledButton.icon(
              key: const Key('prejoin-continue'),
              onPressed: () => _run(context, ref, calls.confirmJoin()),
              icon: Icon(video ? Icons.videocam : Icons.call),
              label: Text(t('call.prejoinContinue')),
            ),
          ]),
        ]),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// 1:1 (P2P or SFU)
// ---------------------------------------------------------------------------

class _OneToOneView extends ConsumerWidget {
  const _OneToOneView();
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = ref.watch(tProvider);
    final c = ref.watch(callProvider);
    final calls = ref.read(callProvider.notifier);
    final peer = ref.watch(chatProvider.select((s) => c.peerUserId == null ? null : s.members[c.peerUserId]));
    final name = peer?.name ?? t('chat.unknownUser');
    final sfu = c.isSfu;
    final peerSharing = c.screenSharerId != null && c.screenSharerId == c.peerUserId;

    final remoteTile = sfu ? c.tiles.where((x) => !x.isLocal).firstOrNull : null;
    final localTile = sfu ? c.tiles.where((x) => x.isLocal).firstOrNull : null;
    final remoteTrack = remoteTile?.screenTrack ?? remoteTile?.camTrack;
    final p2pRemoteVideo = !sfu && calls.hasRemoteVideoTrack && (peerSharing || c.video);
    final hasRemoteVideo = sfu ? remoteTrack != null : p2pRemoteVideo;
    final remoteIsScreen = sfu ? remoteTile?.screenTrack != null : peerSharing;

    final secs = c.startedAt == null || c.status != CallStatus.active ? 0 : DateTime.now().difference(c.startedAt!).inSeconds;
    final stateText = switch (c.status) {
      CallStatus.outgoing => t('call.ringing'),
      CallStatus.connecting => t('call.connecting'),
      _ => callClock(secs),
    };
    final localCam = sfu ? localTile?.camTrack : null;
    final showLocalP2p = !sfu && c.video && calls.local != null && !c.cameraOff && !c.sharing;
    // P2P needs the peer's video transceiver (older apps lack it).
    final shareDisabled = c.status != CallStatus.active || (!sfu && !c.peerCanShare);
    final share = _shareButton(context, ref, disabled: shareDisabled);

    return Column(children: [
      Expanded(
        child: Stack(children: [
          if (hasRemoteVideo)
            Positioned.fill(
              child: sfu
                  ? _TrackView(remoteTrack!, fit: remoteIsScreen ? lk.VideoViewFit.contain : lk.VideoViewFit.cover)
                  : RTCVideoView(calls.remoteRenderer, objectFit: RTCVideoViewObjectFit.RTCVideoViewObjectFitContain),
            )
          else
            Center(
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                Avatar(name: name, url: peer?.image, seed: c.peerUserId, size: 120),
                const SizedBox(height: 16),
                Text(name, style: const TextStyle(color: Colors.white, fontSize: 24, fontWeight: FontWeight.w600)),
                const SizedBox(height: 6),
                Text(stateText, style: const TextStyle(color: CallColors.muted)),
              ]),
            ),
          if (hasRemoteVideo)
            PositionedDirectional(
              top: 16,
              start: 16,
              end: 110,
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(name, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600)),
                Text(remoteIsScreen ? t('call.userIsSharing', {'name': name}) : stateText, style: const TextStyle(color: CallColors.soft)),
              ]),
            ),
          if (c.recording) const PositionedDirectional(top: 16, end: 16, child: _RecordingBadge()),
          if (localCam != null || showLocalP2p)
            PositionedDirectional(
              end: 16,
              bottom: 16,
              width: 110,
              height: 160,
              child: ClipRRect(
                borderRadius: BorderRadius.circular(12),
                child: localCam != null
                    ? _TrackView(localCam, mirror: true)
                    : RTCVideoView(calls.localRenderer, mirror: true, objectFit: RTCVideoViewObjectFit.RTCVideoViewObjectFitCover),
              ),
            ),
        ]),
      ),
      const _SharingBanner(),
      Padding(
        padding: const EdgeInsets.fromLTRB(8, 8, 8, 20),
        child: Wrap(alignment: WrapAlignment.spaceEvenly, spacing: 12, runSpacing: 12, children: [
          _CallButton(icon: c.muted ? Icons.mic_off : Icons.mic, label: t('call.mute'), active: c.muted, onTap: () => _run(context, ref, calls.toggleMic())),
          if (c.video)
            _CallButton(icon: c.cameraOff ? Icons.videocam_off : Icons.videocam, label: t('call.camera'), active: c.cameraOff, onTap: () => _run(context, ref, calls.toggleCam())),
          if (c.video) _CallButton(icon: Icons.cameraswitch_outlined, label: t('mobile.switchCamera'), onTap: () => _run(context, ref, calls.switchCamera())),
          if (!c.video) _CallButton(icon: c.speaker ? Icons.volume_up : Icons.hearing, label: t('mobile.speaker'), active: c.speaker, onTap: () => _run(context, ref, calls.toggleSpeaker())),
          ?share,
          _CallButton(icon: Icons.call_end, label: t('call.hangup'), bg: CallColors.danger, onTap: calls.hangup),
        ]),
      ),
    ]);
  }
}

// ---------------------------------------------------------------------------
// Group (SFU)
// ---------------------------------------------------------------------------

class _Tile extends ConsumerWidget {
  const _Tile({required this.tile, this.large = false});
  final CallTile tile;
  final bool large;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = ref.watch(tProvider);
    final member = ref.watch(chatProvider.select((s) => s.members[tile.userId]));
    final name = tile.isLocal ? t('chat.you') : (member?.name ?? t('chat.unknownUser'));
    return Container(
      key: ValueKey('tile-${tile.userId}'),
      decoration: BoxDecoration(
        color: CallColors.raised,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: tile.speaking ? CallColors.success : Colors.transparent, width: 3),
      ),
      clipBehavior: Clip.antiAlias,
      child: Stack(children: [
        Positioned.fill(
          child: tile.camTrack != null
              ? _TrackView(tile.camTrack!, mirror: tile.isLocal)
              : Center(child: Avatar(name: member?.name ?? name, url: member?.image, seed: tile.userId, size: large ? 96 : 56)),
        ),
        PositionedDirectional(
          start: 6,
          bottom: 6,
          end: 6,
          child: Row(children: [
            Flexible(
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                decoration: BoxDecoration(color: Colors.black54, borderRadius: BorderRadius.circular(6)),
                child: Row(mainAxisSize: MainAxisSize.min, children: [
                  if (!tile.micOn) Icon(Icons.mic_off, size: 14, color: Colors.white, semanticLabel: t('call.micOff')),
                  if (tile.screenTrack != null) Icon(Icons.screen_share_outlined, size: 14, color: Colors.white, semanticLabel: t('call.sharing')),
                  if (!tile.micOn || tile.screenTrack != null) const SizedBox(width: 4),
                  Flexible(child: Text(name, overflow: TextOverflow.ellipsis, style: const TextStyle(color: Colors.white, fontSize: 12))),
                ]),
              ),
            ),
          ]),
        ),
      ]),
    );
  }
}

class _GroupCallView extends ConsumerWidget {
  const _GroupCallView();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = ref.watch(tProvider);
    final c = ref.watch(callProvider);
    final calls = ref.read(callProvider.notifier);
    final me = ref.watch(sessionProvider.select((s) => s.me?.userId ?? ''));
    final allowVideo = ref.watch(sessionProvider.select((s) => s.me?.active?.settings.allowVideo ?? false));
    final conv = ref.watch(chatProvider.select((s) => c.conversationId == null ? null : s.conversations[c.conversationId]));
    final members = ref.watch(chatProvider.select((s) => s.members));

    final missing = c.tiles.map((x) => x.userId).where((id) => !members.containsKey(id)).toList();
    if (missing.isNotEmpty) {
      WidgetsBinding.instance.addPostFrameCallback((_) => ref.read(chatProvider.notifier).ensureMembers(missing));
    }

    final title = conv != null ? conversationTitle(conv, me, members, t) : t('call.groupCall');
    final secs = c.startedAt == null || c.status != CallStatus.active ? 0 : DateTime.now().difference(c.startedAt!).inSeconds;
    final count = c.tiles.isNotEmpty ? c.tiles.length : c.participantIds.length;

    final sharer = c.tiles.where((x) => x.screenTrack != null).firstOrNull;
    final speaker = c.tiles.where((x) => x.userId == c.activeSpeakerId && !x.isLocal).firstOrNull ??
        c.tiles.where((x) => !x.isLocal).firstOrNull ??
        c.tiles.firstOrNull;
    final layout = groupLayoutFor(tiles: c.tiles.length, hasScreenShare: sharer != null);
    final strip = layout == GroupLayout.speaker ? c.tiles.where((x) => x != speaker).toList() : c.tiles;
    final sharerName = sharer == null ? '' : (sharer.isLocal ? t('chat.you') : (members[sharer.userId]?.name ?? t('chat.unknownUser')));
    final share = _shareButton(context, ref, disabled: c.status != CallStatus.active);

    Widget stripView(List<CallTile> tiles) => SizedBox(
          height: 120,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 8),
            itemCount: tiles.length,
            separatorBuilder: (_, _) => const SizedBox(width: 8),
            itemBuilder: (_, i) => SizedBox(width: 96, child: _Tile(tile: tiles[i])),
          ),
        );

    Widget main;
    switch (layout) {
      case GroupLayout.stage:
        main = Column(children: [
          Expanded(
            child: Stack(children: [
              Positioned.fill(child: _TrackView(sharer!.screenTrack!, fit: lk.VideoViewFit.contain)),
              PositionedDirectional(
                start: 8,
                top: 8,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(color: Colors.black54, borderRadius: BorderRadius.circular(6)),
                  child: Text(t('call.userIsSharing', {'name': sharerName}), style: const TextStyle(color: Colors.white, fontSize: 12)),
                ),
              ),
            ]),
          ),
          const SizedBox(height: 8),
          stripView(strip),
        ]);
      case GroupLayout.speaker:
        main = Column(children: [
          Expanded(child: Padding(padding: const EdgeInsets.symmetric(horizontal: 8), child: _Tile(tile: speaker!, large: true))),
          const SizedBox(height: 8),
          stripView(strip),
        ]);
      case GroupLayout.grid:
        main = LayoutBuilder(builder: (context, box) {
          final n = c.tiles.length;
          final cols = n <= 2 ? 1 : 2;
          final rows = (n / cols).ceil().clamp(1, gridMaxTiles);
          const gap = 8.0;
          final w = (box.maxWidth - 16 - gap * (cols - 1)) / cols;
          final h = (box.maxHeight - gap * (rows - 1)) / rows;
          return GridView.count(
            padding: const EdgeInsets.symmetric(horizontal: 8),
            crossAxisCount: cols,
            mainAxisSpacing: gap,
            crossAxisSpacing: gap,
            childAspectRatio: h > 0 ? (w / h).clamp(0.4, 3.0) : 1,
            physics: const NeverScrollableScrollPhysics(),
            children: [for (final tile in c.tiles) _Tile(tile: tile)],
          );
        });
    }

    return Column(children: [
      Padding(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
        child: Row(children: [
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(title, overflow: TextOverflow.ellipsis, style: const TextStyle(color: Colors.white, fontSize: 17, fontWeight: FontWeight.w600)),
              Text(
                '${c.status == CallStatus.active ? callClock(secs) : t('call.connecting')} · ${t('call.participants', {'count': count})}',
                style: const TextStyle(color: CallColors.soft, fontSize: 13),
              ),
            ]),
          ),
          if (c.recording) const _RecordingBadge(),
        ]),
      ),
      Expanded(child: main),
      const SizedBox(height: 8),
      const _SharingBanner(),
      Padding(
        padding: const EdgeInsets.fromLTRB(8, 4, 8, 20),
        child: Wrap(alignment: WrapAlignment.spaceEvenly, spacing: 10, runSpacing: 10, children: [
          _CallButton(icon: c.muted ? Icons.mic_off : Icons.mic, label: t('call.mute'), active: c.muted, onTap: () => _run(context, ref, calls.toggleMic())),
          if (allowVideo)
            _CallButton(icon: c.cameraOff ? Icons.videocam_off : Icons.videocam, label: t('call.camera'), active: c.cameraOff, onTap: () => _run(context, ref, calls.toggleCam())),
          ?share,
          _CallButton(icon: Icons.people_outline, label: t('call.participantsTitle'), onTap: () => _showParticipants(context)),
          _CallButton(icon: c.speaker ? Icons.volume_up : Icons.hearing, label: t('mobile.speaker'), active: c.speaker, onTap: () => _run(context, ref, calls.toggleSpeaker())),
          _CallButton(icon: Icons.call_end, label: t('call.leave'), bg: CallColors.danger, onTap: calls.hangup),
        ]),
      ),
    ]);
  }

  void _showParticipants(BuildContext context) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (_) => const _ParticipantsSheet(),
    );
  }
}

/// Participant list with host actions (mute, camera off, stop share, remove, end for everyone).
class _ParticipantsSheet extends ConsumerWidget {
  const _ParticipantsSheet();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = ref.watch(tProvider);
    final c = ref.watch(callProvider);
    final calls = ref.read(callProvider.notifier);
    final me = ref.watch(sessionProvider.select((s) => s.me?.userId ?? ''));
    final isOrgAdmin = ref.watch(sessionProvider.select((s) => s.me?.active?.isOrgAdmin ?? false));
    final convRole = ref.watch(chatProvider.select((s) => c.conversationId == null ? null : s.conversations[c.conversationId]?.myRole));
    final members = ref.watch(chatProvider.select((s) => s.members));
    final canModerate = canModerateCall(hostId: c.hostId, me: me, conversationRole: convRole, isOrgAdmin: isOrgAdmin);
    if (c.status == CallStatus.idle) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (context.mounted) Navigator.of(context).maybePop();
      });
    }

    return SafeArea(
      child: ConstrainedBox(
        constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.75),
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 8, 4),
            child: Row(children: [
              Expanded(child: Text(t('call.participantsTitle'), style: Theme.of(context).textTheme.titleMedium)),
              IconButton(onPressed: () => Navigator.pop(context), icon: const Icon(Icons.close), tooltip: t('common.close')),
            ]),
          ),
          Flexible(
            child: ListView(shrinkWrap: true, children: [
              for (final tile in c.tiles)
                Builder(builder: (context) {
                  final m = members[tile.userId];
                  final name = m?.name ?? t('chat.unknownUser');
                  return ListTile(
                    key: ValueKey('person-${tile.userId}'),
                    leading: Avatar(name: name, url: m?.image, seed: tile.userId, size: 36),
                    title: Text(tile.isLocal ? '$name (${t('chat.you')})' : name, overflow: TextOverflow.ellipsis),
                    trailing: Row(mainAxisSize: MainAxisSize.min, children: [
                      Icon(tile.micOn ? Icons.mic : Icons.mic_off, size: 20, semanticLabel: tile.micOn ? t('call.micOn') : t('call.micOff')),
                      if (canModerate && !tile.isLocal) ...[
                        if (tile.micOn)
                          IconButton(
                            tooltip: t('call.mod.mute', {'name': name}),
                            icon: const Icon(Icons.mic_off_outlined),
                            onPressed: () => _run(context, ref, calls.muteParticipant(tile.userId, 'audio')),
                          ),
                        if (tile.camTrack != null)
                          IconButton(
                            tooltip: t('call.mod.camera', {'name': name}),
                            icon: const Icon(Icons.videocam_off_outlined),
                            onPressed: () => _run(context, ref, calls.muteParticipant(tile.userId, 'video')),
                          ),
                        if (tile.screenTrack != null)
                          IconButton(
                            tooltip: t('call.mod.stopShare', {'name': name}),
                            icon: const Icon(Icons.stop_screen_share_outlined),
                            onPressed: () => _run(context, ref, calls.muteParticipant(tile.userId, 'screen')),
                          ),
                        IconButton(
                          tooltip: t('call.mod.remove', {'name': name}),
                          icon: Icon(Icons.person_remove_outlined, color: Theme.of(context).colorScheme.error),
                          onPressed: () async {
                            final ok = await confirm(context,
                                title: t('call.mod.removeTitle', {'name': name}), body: t('call.mod.removeBody'), action: t('call.mod.removeConfirm'), t: t, danger: true);
                            if (ok && context.mounted) await _run(context, ref, calls.removeParticipant(tile.userId));
                          },
                        ),
                      ],
                    ]),
                  );
                }),
            ]),
          ),
          if (canModerate)
            Padding(
              padding: const EdgeInsets.all(16),
              child: SizedBox(
                width: double.infinity,
                child: FilledButton.icon(
                  style: FilledButton.styleFrom(backgroundColor: Theme.of(context).colorScheme.error),
                  icon: const Icon(Icons.call_end),
                  label: Text(t('call.mod.endAll')),
                  onPressed: () async {
                    final ok = await confirm(context, title: t('call.mod.endAllTitle'), body: t('call.mod.endAllBody'), action: t('call.mod.endAll'), t: t, danger: true);
                    if (ok && context.mounted) await _run(context, ref, calls.endForAll());
                  },
                ),
              ),
            ),
        ]),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Org recording notice
// ---------------------------------------------------------------------------

/// The org-wide call-recording notice. The member must acknowledge it: no close button,
/// no back, no barrier tap. Driven by `org:recording-notice`, `me.active.recordingNotice`
/// and the `recording-notice` push.
class RecordingNoticeLayer extends ConsumerStatefulWidget {
  const RecordingNoticeLayer({super.key});
  @override
  ConsumerState<RecordingNoticeLayer> createState() => _RecordingNoticeLayerState();
}

class _RecordingNoticeLayerState extends ConsumerState<RecordingNoticeLayer> {
  bool _busy = false;
  String? _error;

  Future<void> _ack() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(recordingNoticeProvider.notifier).acknowledge();
    } catch (e) {
      if (mounted) setState(() => _error = errorText(e, ref.read(tProvider)));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final notice = ref.watch(recordingNoticeProvider);
    if (notice == null) return const SizedBox.shrink();
    final t = ref.watch(tProvider);
    final org = ref.watch(sessionProvider.select((s) => s.me?.active?.name ?? ''));
    final scheme = Theme.of(context).colorScheme;
    return PopScope(
      canPop: false,
      child: Stack(children: [
        const ModalBarrier(dismissible: false, color: Colors.black54),
        Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Material(
              color: scheme.surface,
              borderRadius: BorderRadius.circular(16),
              child: Padding(
                padding: const EdgeInsets.all(20),
                child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Row(children: [
                    Icon(notice.recordCalls ? Icons.fiber_manual_record : Icons.shield_outlined, color: notice.recordCalls ? CallColors.danger : scheme.primary),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        notice.recordCalls ? t('recordingNotice.onTitle') : t('recordingNotice.offTitle'),
                        style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600),
                      ),
                    ),
                  ]),
                  const SizedBox(height: 12),
                  Text(notice.recordCalls ? t('recordingNotice.onBody', {'org': org}) : t('recordingNotice.offBody', {'org': org})),
                  if (_error != null) ...[
                    const SizedBox(height: 8),
                    Text(_error!, style: TextStyle(color: scheme.error)),
                  ],
                  const SizedBox(height: 20),
                  Align(
                    alignment: AlignmentDirectional.centerEnd,
                    child: FilledButton(
                      key: const Key('ack-recording-notice'),
                      onPressed: _busy ? null : _ack,
                      child: Text(t('recordingNotice.ack')),
                    ),
                  ),
                ]),
              ),
            ),
          ),
        ),
      ]),
    );
  }
}
