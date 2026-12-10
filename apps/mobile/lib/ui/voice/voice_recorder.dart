import 'dart:async';
import 'dart:io';
import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:path_provider/path_provider.dart';
import 'package:record/record.dart';

import 'voice_cache.dart';
import 'voice_playback.dart';

enum RecPhase { idle, starting, recording, paused, preview }

enum StopMode { cancel, preview, send }

/// A finished recording: an AAC/M4A file, its length and its waveform.
class VoiceClip {
  const VoiceClip({required this.path, required this.duration, required this.peaks});
  final String path;
  final Duration duration;
  final List<double> peaks;
}

/// Records a voice note: live input levels, pause/resume, a 10-minute cap (it then stops into
/// preview on its own) and a clip with a waveform built from the levels.
class VoiceRecorder extends ChangeNotifier {
  VoiceRecorder({this.maxDuration = const Duration(minutes: 10)});

  final Duration maxDuration;
  final _rec = AudioRecorder();
  final _sw = Stopwatch();
  final List<double> levels = [];
  StreamSubscription<Amplitude>? _amp;
  Timer? _ticker;
  String? _path;
  bool _cancelWhileStarting = false;
  bool _disposed = false;

  RecPhase phase = RecPhase.idle;
  VoiceClip? clip;

  Duration get elapsed => _sw.elapsed;

  void _set(RecPhase p) {
    phase = p;
    if (!_disposed) notifyListeners();
  }

  /// Starts recording; false when the microphone is not allowed.
  Future<bool> start() async {
    if (phase != RecPhase.idle) return phase != RecPhase.preview;
    _cancelWhileStarting = false;
    levels.clear();
    clip = null;
    _set(RecPhase.starting);
    unawaited(VoicePlayback.instance.stop());
    if (!await _rec.hasPermission()) {
      _set(RecPhase.idle);
      return false;
    }
    if (_cancelWhileStarting || _disposed) {
      _set(RecPhase.idle);
      return true;
    }
    final dir = await getTemporaryDirectory();
    _path = '${dir.path}${Platform.pathSeparator}voice-${DateTime.now().millisecondsSinceEpoch}.m4a';
    await _rec.start(
      const RecordConfig(encoder: AudioEncoder.aacLc, bitRate: 64000, sampleRate: 44100, numChannels: 1),
      path: _path!,
    );
    if (_cancelWhileStarting || _disposed) {
      await _discard();
      _set(RecPhase.idle);
      return true;
    }
    _sw
      ..reset()
      ..start();
    _amp = _rec.onAmplitudeChanged(const Duration(milliseconds: 60)).listen((a) {
      if (phase != RecPhase.recording) return;
      levels.add(_level(a.current));
      if (!_disposed) notifyListeners();
    });
    _ticker = Timer.periodic(const Duration(milliseconds: 200), (_) {
      if (phase == RecPhase.recording && _sw.elapsed >= maxDuration) {
        unawaited(stop(StopMode.preview));
      } else if (phase == RecPhase.recording && !_disposed) {
        notifyListeners();
      }
    });
    _set(RecPhase.recording);
    return true;
  }

  /// dBFS (about -45 silence .. 0 loud) to 0..1.
  static double _level(double db) {
    if (db.isNaN || db.isInfinite) return 0.05;
    return math.max(0.05, math.min(1, (db + 45) / 45));
  }

  Future<void> pause() async {
    if (phase != RecPhase.recording) return;
    await _rec.pause();
    _sw.stop();
    _set(RecPhase.paused);
  }

  Future<void> resume() async {
    if (phase != RecPhase.paused) return;
    await _rec.resume();
    _sw.start();
    _set(RecPhase.recording);
  }

  /// Stops: `cancel` deletes the file, `preview` keeps it for review, `send` returns the clip and resets.
  Future<VoiceClip?> stop(StopMode mode) async {
    if (phase == RecPhase.starting) {
      _cancelWhileStarting = true;
      return null;
    }
    if (phase != RecPhase.recording && phase != RecPhase.paused) return null;
    _ticker?.cancel();
    await _amp?.cancel();
    _amp = null;
    _sw.stop();
    final path = await _rec.stop() ?? _path;
    if (mode == StopMode.cancel || path == null) {
      await _discard(path);
      _set(RecPhase.idle);
      return null;
    }
    final c = VoiceClip(path: path, duration: _sw.elapsed, peaks: downsample(levels, kWaveBars, 0.5));
    if (mode == StopMode.preview) {
      clip = c;
      _set(RecPhase.preview);
      return c;
    }
    _path = null;
    _set(RecPhase.idle);
    return c;
  }

  /// Leaves preview, deleting the file unless it was sent.
  Future<void> reset({bool keepFile = false}) async {
    final c = clip;
    clip = null;
    if (c != null) await VoicePlayback.instance.release('preview:${c.path}');
    if (c != null && !keepFile) await _discard(c.path);
    _path = null;
    _set(RecPhase.idle);
  }

  Future<void> _discard([String? path]) async {
    final p = path ?? _path;
    _path = null;
    if (p == null) return;
    try {
      await File(p).delete();
    } catch (_) {}
  }

  @override
  void dispose() {
    _disposed = true;
    _ticker?.cancel();
    unawaited(_amp?.cancel());
    if (phase == RecPhase.recording || phase == RecPhase.paused) {
      unawaited(_rec.stop().then((p) => _discard(p)));
    } else if (clip != null) {
      unawaited(_discard(clip!.path));
    }
    unawaited(_rec.dispose());
    super.dispose();
  }
}
