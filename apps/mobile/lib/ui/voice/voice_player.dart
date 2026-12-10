import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../state/session.dart';
import '../theme.dart';
import 'voice_cache.dart';
import 'voice_playback.dart';
import 'waveform.dart';

enum VoiceTone { incoming, outgoing, neutral }

/// Voice-note player: play/pause, waveform with seeking, elapsed/total time and 1×/1.5×/2× speed.
/// Pass [fileId] for a stored note (downloaded and decoded on first view) or [local] for a recording preview.
class VoicePlayer extends ConsumerStatefulWidget {
  const VoicePlayer({super.key, required this.id, this.fileId, this.local, this.tone = VoiceTone.incoming})
      : assert(fileId != null || local != null);

  final String id;
  final String? fileId;
  final VoiceSource? local;
  final VoiceTone tone;

  @override
  ConsumerState<VoicePlayer> createState() => _VoicePlayerState();
}

class _VoicePlayerState extends ConsumerState<VoicePlayer> {
  final _pb = VoicePlayback.instance;
  VoiceSource? _loaded;
  bool _failed = false;
  bool _loading = false;
  late final List<double> _placeholder = placeholderPeaks(widget.id);

  VoiceSource? get _source => widget.local ?? _loaded;

  @override
  void initState() {
    super.initState();
    unawaited(_pb.loadSpeed());
    if (widget.fileId != null) unawaited(_load());
  }

  Future<void> _load() async {
    final api = ref.read(sessionProvider).api;
    if (api == null) return;
    setState(() => _loading = true);
    try {
      final s = await VoiceCache.instance.load(api, widget.fileId!);
      if (!mounted) return;
      setState(() {
        _loaded = s.path.isEmpty ? null : s;
        _failed = s.path.isEmpty;
        _loading = false;
      });
    } catch (_) {
      if (mounted) {
        setState(() {
          _failed = true;
          _loading = false;
        });
      }
    }
  }

  Future<void> _toggle() async {
    final s = _source;
    if (s == null) {
      if (!_loading) await _load();
      return;
    }
    try {
      await _pb.toggle(widget.id, s.path);
    } catch (_) {
      if (mounted) setState(() => _failed = true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = ref.watch(tProvider);
    final c = AppColors.of(context);
    final (btnBg, btnFg, played, rest) = switch (widget.tone) {
      VoiceTone.outgoing => (c.bubbleOutForeground, c.bubbleOut, c.bubbleOutForeground, c.bubbleOutForeground.withValues(alpha: 0.4)),
      VoiceTone.incoming => (c.primary, c.primaryForeground, c.primary, c.mutedForeground.withValues(alpha: 0.35)),
      VoiceTone.neutral => (c.primary, c.primaryForeground, c.foreground, c.mutedForeground.withValues(alpha: 0.35)),
    };
    final fg = widget.tone == VoiceTone.outgoing ? c.bubbleOutForeground : c.foreground;

    return ListenableBuilder(
      listenable: _pb,
      builder: (context, _) {
        final playing = _pb.playingId == widget.id;
        final s = _source;
        final duration = s?.duration ?? _pb.durationOf(widget.id) ?? Duration.zero;
        return StreamBuilder<Duration>(
          stream: playing ? _pb.positionStream : null,
          builder: (context, snap) {
            final pos = playing ? (snap.data ?? _pb.positionOf(widget.id)) : _pb.positionOf(widget.id);
            final progress = duration.inMilliseconds == 0 ? 0.0 : (pos.inMilliseconds / duration.inMilliseconds).clamp(0.0, 1.0);
            final shown = playing || pos > Duration.zero ? pos : duration;
            final peaks = s?.peaks ?? _placeholder;
            final waiting = (playing && _pb.buffering) || (_loading && s == null);
            return SizedBox(
              width: 248,
              child: Row(children: [
                Semantics(
                  button: true,
                  label: playing ? t('voice.pause') : t('voice.play'),
                  child: Material(
                    color: btnBg,
                    shape: const CircleBorder(),
                    child: InkWell(
                      key: Key('voice-play-${widget.id}'),
                      customBorder: const CircleBorder(),
                      onTap: _failed && s == null ? null : _toggle,
                      child: SizedBox(
                        width: 40,
                        height: 40,
                        child: Center(
                          child: waiting
                              ? SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2, color: btnFg))
                              : Icon(playing ? Icons.pause_rounded : Icons.play_arrow_rounded, color: btnFg, size: 24),
                        ),
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(mainAxisSize: MainAxisSize.min, children: [
                    AnimatedOpacity(
                      opacity: s?.peaks == null && !_failed && _loading ? 0.5 : 1,
                      duration: const Duration(milliseconds: 250),
                      child: Waveform(
                        peaks: peaks,
                        progress: progress,
                        played: played,
                        rest: rest,
                        onSeek: duration > Duration.zero && s != null
                            ? (r) => _pb.seek(widget.id, s.path, Duration(milliseconds: (r * duration.inMilliseconds).round()))
                            : null,
                        semanticLabel: t('voice.seek'),
                        semanticValue: '${formatClock(pos)} / ${formatClock(duration)}',
                      ),
                    ),
                    const SizedBox(height: 2),
                    Row(children: [
                      Text(
                        _failed && duration == Duration.zero ? t('voice.unavailable') : formatClock(shown),
                        style: TextStyle(fontSize: 11, height: 1.3, color: fg.withValues(alpha: 0.8), fontFeatures: const [FontFeature.tabularFigures()]),
                      ),
                      const Spacer(),
                      Semantics(
                        button: true,
                        label: t('voice.speed', {'speed': _fmtSpeed(_pb.speed)}),
                        excludeSemantics: true,
                        child: InkWell(
                          borderRadius: BorderRadius.circular(10),
                          onTap: _pb.cycleSpeed,
                          child: Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
                            child: Text('${_fmtSpeed(_pb.speed)}×',
                                style: TextStyle(fontSize: 11, height: 1.3, fontWeight: FontWeight.w600, color: fg.withValues(alpha: 0.85))),
                          ),
                        ),
                      ),
                    ]),
                  ]),
                ),
              ]),
            );
          },
        );
      },
    );
  }
}

String _fmtSpeed(double s) => s == s.roundToDouble() ? s.toStringAsFixed(0) : s.toString();

