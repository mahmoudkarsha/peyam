import 'dart:async';

import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../state/session.dart';
import '../common.dart';
import '../theme.dart';
import 'voice_cache.dart';
import 'voice_player.dart';
import 'voice_recorder.dart';
import 'waveform.dart';

const _lockDistance = 70.0;
const _cancelDistance = 110.0;
const _tapMs = 300;

/// Shorter holds are treated as accidental and dropped.
const _minClip = Duration(milliseconds: 600);

class _Hold {
  _Hold(this.pointer, this.origin, this.rtl) : at = DateTime.now();
  final int pointer;
  final Offset origin;
  final bool rtl;
  final DateTime at;
}

class _Press {
  bool started = false;
  String? outcome; // cancel | handsFree | send
}

/// Voice notes in the composer, the same gestures as the web:
/// - hold the mic to record and release to send; slide toward the start edge to cancel, swipe up to lock;
/// - a tap records hands-free: pause/resume, stop to review, then send or delete.
/// While idle it renders `builder(mic)`: the normal input row with the mic button in it.
class VoiceComposer extends ConsumerStatefulWidget {
  const VoiceComposer({super.key, required this.onSend, required this.builder, this.disabled = false});

  final bool disabled;
  final Future<void> Function(VoiceClip clip) onSend;
  final Widget Function(Widget mic) builder;

  @override
  ConsumerState<VoiceComposer> createState() => _VoiceComposerState();
}

class _VoiceComposerState extends ConsumerState<VoiceComposer> {
  final _rec = VoiceRecorder();
  _Hold? _hold;
  bool _locked = false;
  Offset _drag = Offset.zero;

  @override
  void initState() {
    super.initState();
    _rec.addListener(_onRec);
  }

  void _onRec() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    _detach();
    _rec.removeListener(_onRec);
    _rec.dispose();
    super.dispose();
  }

  void _detach() {
    final h = _hold;
    if (h != null) GestureBinding.instance.pointerRouter.removeRoute(h.pointer, _route);
    _hold = null;
    if (mounted) setState(() => _drag = Offset.zero);
  }

  Future<void> _send() async {
    final clip = await _rec.stop(StopMode.send);
    if (clip == null) return;
    if (clip.duration < _minClip) {
      if (mounted) showInfo(context, ref.read(tProvider)('voice.holdHint'));
      return;
    }
    await widget.onSend(clip);
  }

  void _cancel() {
    _detach();
    setState(() => _locked = false);
    HapticFeedback.lightImpact();
    unawaited(_rec.stop(StopMode.cancel));
  }

  void _micDenied() {
    if (mounted) showInfo(context, ref.read(tProvider)('errors.MIC_DENIED'));
  }

  Future<void> _startHandsFree() async {
    setState(() => _locked = true);
    if (!await _rec.start()) {
      if (mounted) setState(() => _locked = false);
      _micDenied();
    }
  }

  _Press? _press;

  void _onDown(PointerDownEvent e) {
    if (widget.disabled || _hold != null || _rec.phase != RecPhase.idle) return;
    final h = _Hold(e.pointer, e.position, Directionality.of(context) == TextDirection.rtl);
    _hold = h;
    final press = _Press();
    _press = press;
    setState(() => _locked = false);
    HapticFeedback.selectionClick();
    GestureBinding.instance.pointerRouter.addRoute(e.pointer, _route);
    unawaited(_rec.start().then((ok) {
      press.started = ok;
      if (!ok) {
        _detach();
        if (mounted) setState(() => _locked = false);
        _micDenied();
      } else if (press.outcome == 'cancel') {
        unawaited(_rec.stop(StopMode.cancel));
      }
    }));
  }

  void _route(PointerEvent ev) {
    final h = _hold;
    final press = _press;
    if (h == null || press == null || ev.pointer != h.pointer) return;
    if (ev is PointerMoveEvent) {
      // dx < 0: toward the start edge (left in LTR, right in RTL).
      final dx = ((ev.position.dx - h.origin.dx) * (h.rtl ? -1 : 1)).clamp(double.negativeInfinity, 0.0);
      final dy = (ev.position.dy - h.origin.dy).clamp(double.negativeInfinity, 0.0);
      if (dy < -_lockDistance) {
        _detach();
        setState(() => _locked = true);
        HapticFeedback.mediumImpact();
        return;
      }
      if (dx < -_cancelDistance) {
        press.outcome = 'cancel';
        _cancel();
        return;
      }
      setState(() => _drag = Offset(dx, dy));
    } else if (ev is PointerUpEvent || ev is PointerCancelEvent) {
      final quick = DateTime.now().difference(h.at).inMilliseconds < _tapMs;
      final still = (ev.position - h.origin).distance < 10;
      _detach();
      if (ev is PointerCancelEvent) {
        press.outcome = 'cancel';
        unawaited(_rec.stop(StopMode.cancel));
      } else if ((quick && still) || !press.started) {
        // A tap records hands-free; so does a release while the permission prompt was open.
        press.outcome = 'handsFree';
        setState(() => _locked = true);
      } else {
        press.outcome = 'send';
        unawaited(_send());
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = ref.watch(tProvider);
    final c = AppColors.of(context);

    final mic = Semantics(
      button: true,
      label: t('chat.recordVoice'),
      hint: t('voice.holdHint'),
      onTap: widget.disabled ? null : _startHandsFree,
      child: Tooltip(
        message: t('voice.holdHint'),
        child: Listener(
          key: const Key('voice-record'),
          onPointerDown: _onDown,
          child: SizedBox(
            width: 44,
            height: 44,
            child: Icon(LucideIcons.mic, size: 22, color: widget.disabled ? c.mutedForeground.withValues(alpha: 0.4) : c.mutedForeground),
          ),
        ),
      ),
    );

    if (_rec.phase == RecPhase.idle) return widget.builder(mic);

    final recording = _rec.phase == RecPhase.recording || _rec.phase == RecPhase.starting;

    // Review before sending.
    final clip = _rec.clip;
    if (_rec.phase == RecPhase.preview && clip != null) {
      return Padding(
        key: const Key('voice-preview'),
        padding: const EdgeInsets.all(6),
        child: Row(children: [
          _RoundButton(
            icon: LucideIcons.trash2,
            color: c.destructive,
            label: t('voice.discard'),
            onTap: () {
              setState(() => _locked = false);
              unawaited(_rec.reset());
            },
          ),
          Expanded(
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              decoration: BoxDecoration(color: c.muted, borderRadius: BorderRadius.circular(999)),
              child: VoicePlayer(
                id: 'preview:${clip.path}',
                local: VoiceSource(path: clip.path, peaks: clip.peaks, duration: clip.duration),
                tone: VoiceTone.incoming,
              ),
            ),
          ),
          const SizedBox(width: 6),
          _SendButton(
            label: t('chat.send'),
            onTap: () async {
              setState(() => _locked = false);
              final c = clip;
              await _rec.reset(keepFile: true);
              await widget.onSend(c);
            },
          ),
        ]),
      );
    }

    final live = Row(children: [
      _RecDot(active: recording),
      const SizedBox(width: 10),
      SizedBox(
        width: 48,
        child: Text(
          formatClock(_rec.elapsed),
          key: const Key('voice-timer'),
          style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500, fontFeatures: [FontFeature.tabularFigures()]),
        ),
      ),
      Expanded(child: LiveBars(levels: _rec.levels, active: recording)),
    ]);

    // Hands-free (tapped or locked).
    if (_locked) {
      return Padding(
        key: const Key('voice-recording'),
        padding: const EdgeInsets.all(6),
        child: Row(children: [
          _RoundButton(icon: LucideIcons.trash2, color: c.destructive, label: t('voice.discard'), onTap: _cancel),
          Expanded(
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(color: c.muted, borderRadius: BorderRadius.circular(999)),
              child: live,
            ),
          ),
          if (_rec.phase == RecPhase.paused)
            _RoundButton(icon: LucideIcons.mic, color: c.destructive, label: t('voice.resume'), onTap: _rec.resume)
          else
            _RoundButton(
              icon: LucideIcons.pause,
              label: t('voice.pauseRecording'),
              onTap: _rec.phase == RecPhase.starting ? null : _rec.pause,
            ),
          _RoundButton(
            icon: LucideIcons.square,
            iconSize: 16,
            label: t('voice.review'),
            onTap: _rec.phase == RecPhase.starting ? null : () => _rec.stop(StopMode.preview),
          ),
          _SendButton(
            label: t('chat.send'),
            onTap: _rec.phase == RecPhase.starting
                ? null
                : () {
                    setState(() => _locked = false);
                    unawaited(_send());
                  },
          ),
        ]),
      );
    }

    // Holding the mic.
    final dirSign = Directionality.of(context) == TextDirection.rtl ? -1.0 : 1.0;
    final cancelProgress = (-_drag.dx / _cancelDistance).clamp(0.0, 1.0);
    final lockProgress = (-_drag.dy / _lockDistance).clamp(0.0, 1.0);
    return Padding(
      key: const Key('voice-recording'),
      padding: const EdgeInsets.all(6),
      child: SizedBox(
        height: 48,
        child: Row(children: [
          const SizedBox(width: 8),
          Expanded(
            child: Row(children: [
              Expanded(child: live),
              const SizedBox(width: 12),
              Transform.translate(
                offset: Offset(_drag.dx * dirSign, 0),
                child: Opacity(
                  opacity: 1 - cancelProgress * 0.8,
                  child: Row(mainAxisSize: MainAxisSize.min, children: [
                    Transform.flip(
                      flipX: dirSign < 0,
                      child: Icon(LucideIcons.chevronLeft, size: 16, color: c.mutedForeground),
                    ),
                    Text(t('voice.slideToCancel'), style: TextStyle(fontSize: 13.5, color: c.mutedForeground)),
                  ]),
                ),
              ),
            ]),
          ),
          const SizedBox(width: 8),
          SizedBox(
            width: 48,
            height: 48,
            child: Stack(clipBehavior: Clip.none, alignment: Alignment.center, children: [
              Positioned(
                bottom: 60 + _drag.dy * 0.5,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
                  decoration: BoxDecoration(
                    color: c.popover,
                    borderRadius: BorderRadius.circular(999),
                    border: Border.all(color: c.border),
                    boxShadow: const [BoxShadow(color: Color(0x22000000), blurRadius: 8, offset: Offset(0, 2))],
                  ),
                  child: Column(mainAxisSize: MainAxisSize.min, children: [
                    Icon(LucideIcons.lock, size: 16, color: lockProgress > 0.6 ? c.primary : c.mutedForeground),
                    const SizedBox(height: 2),
                    Icon(LucideIcons.chevronUp, size: 14, color: c.mutedForeground),
                  ]),
                ),
              ),
              Transform.translate(
                offset: Offset(_drag.dx * dirSign, _drag.dy),
                child: Transform.scale(
                  scale: 1.25,
                  child: Container(
                    width: 48,
                    height: 48,
                    decoration: BoxDecoration(
                      color: c.primary,
                      shape: BoxShape.circle,
                      boxShadow: [
                        BoxShadow(color: c.primary.withValues(alpha: 0.25), spreadRadius: 4),
                        const BoxShadow(color: Color(0x33000000), blurRadius: 10, offset: Offset(0, 4)),
                      ],
                    ),
                    child: Icon(LucideIcons.mic, size: 20, color: c.primaryForeground),
                  ),
                ),
              ),
            ]),
          ),
        ]),
      ),
    );
  }
}

class _RecDot extends StatefulWidget {
  const _RecDot({required this.active});
  final bool active;
  @override
  State<_RecDot> createState() => _RecDotState();
}

class _RecDotState extends State<_RecDot> with SingleTickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 1000))..repeat();

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = AppColors.of(context);
    final color = widget.active ? c.destructive : c.mutedForeground;
    return SizedBox(
      width: 10,
      height: 10,
      child: AnimatedBuilder(
        animation: _c,
        builder: (_, _) => Stack(alignment: Alignment.center, children: [
          if (widget.active)
            Transform.scale(
              scale: 1 + _c.value,
              child: Container(
                decoration: BoxDecoration(shape: BoxShape.circle, color: color.withValues(alpha: 0.6 * (1 - _c.value))),
              ),
            ),
          Container(decoration: BoxDecoration(shape: BoxShape.circle, color: color)),
        ]),
      ),
    );
  }
}

class _RoundButton extends StatelessWidget {
  const _RoundButton({required this.icon, required this.label, this.onTap, this.color, this.iconSize = 20});
  final IconData icon;
  final String label;
  final VoidCallback? onTap;
  final Color? color;
  final double iconSize;

  @override
  Widget build(BuildContext context) => IconButton(
        onPressed: onTap,
        tooltip: label,
        iconSize: iconSize,
        color: color,
        icon: Icon(icon, size: iconSize, fill: icon == LucideIcons.square ? 1 : 0),
      );
}

class _SendButton extends StatelessWidget {
  const _SendButton({required this.label, this.onTap});
  final String label;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final rtl = Directionality.of(context) == TextDirection.rtl;
    return IconButton.filled(
      key: const Key('voice-send'),
      onPressed: onTap,
      tooltip: label,
      style: filledIconStyle(context, size: 44),
      icon: Transform.flip(flipX: rtl, child: const Icon(LucideIcons.sendHorizontal, size: 20)),
    );
  }
}
