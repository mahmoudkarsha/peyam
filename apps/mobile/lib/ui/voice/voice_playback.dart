import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:just_audio/just_audio.dart';
import 'package:shared_preferences/shared_preferences.dart';

const kVoiceSpeeds = [1.0, 1.5, 2.0];
const _speedKey = 'voice_speed';

/// One player for every voice note: starting one pauses the other, as on the web.
/// Each note keeps its own position while another one plays.
class VoicePlayback extends ChangeNotifier {
  VoicePlayback._();
  static final instance = VoicePlayback._();

  AudioPlayer? _player;
  StreamSubscription<PlayerState>? _stateSub;
  String? _loadedId;
  String? _loadedPath;
  String? playingId;
  bool buffering = false;
  double speed = 1;
  final _positions = <String, Duration>{};
  final _durations = <String, Duration>{};
  bool _speedLoaded = false;

  AudioPlayer get _p {
    final p = _player ??= AudioPlayer();
    _stateSub ??= p.playerStateStream.listen((s) {
      final wasBuffering = buffering;
      buffering = s.processingState == ProcessingState.loading || s.processingState == ProcessingState.buffering;
      if (s.processingState == ProcessingState.completed && _loadedId != null) {
        _positions[_loadedId!] = Duration.zero;
        playingId = null;
        unawaited(p.pause());
        unawaited(p.seek(Duration.zero));
        notifyListeners();
      } else if (wasBuffering != buffering) {
        notifyListeners();
      }
    });
    return p;
  }

  Future<void> loadSpeed() async {
    if (_speedLoaded) return;
    _speedLoaded = true;
    final v = (await SharedPreferences.getInstance()).getDouble(_speedKey);
    if (v != null && kVoiceSpeeds.contains(v)) {
      speed = v;
      notifyListeners();
    }
  }

  Stream<Duration> get positionStream => _p.positionStream;

  Duration positionOf(String id) => id == _loadedId ? _p.position : (_positions[id] ?? Duration.zero);

  /// Length reported by the player for a note it has loaded (decoded notes know theirs already).
  Duration? durationOf(String id) => _durations[id];

  Future<void> _ensureLoaded(String id, String path) async {
    if (_loadedId == id && _loadedPath == path) return;
    if (_loadedId != null) _positions[_loadedId!] = _p.position;
    _loadedId = id;
    _loadedPath = path;
    final d = await _p.setFilePath(path, initialPosition: _positions[id]);
    if (d != null) _durations[id] = d;
    await _p.setSpeed(speed);
  }

  Future<void> toggle(String id, String path) async {
    if (playingId == id) {
      playingId = null;
      notifyListeners();
      await _p.pause();
      return;
    }
    playingId = id;
    notifyListeners();
    try {
      await _ensureLoaded(id, path);
      unawaited(_p.play());
    } catch (_) {
      playingId = null;
      notifyListeners();
      rethrow;
    }
  }

  Future<void> seek(String id, String path, Duration to) async {
    if (_loadedId != id) {
      _positions[id] = to;
      if (playingId == null) {
        notifyListeners();
        return;
      }
      await _ensureLoaded(id, path);
    }
    await _p.seek(to);
    notifyListeners();
  }

  Future<void> cycleSpeed() async {
    speed = kVoiceSpeeds[(kVoiceSpeeds.indexOf(speed) + 1) % kVoiceSpeeds.length];
    notifyListeners();
    await _player?.setSpeed(speed);
    await (await SharedPreferences.getInstance()).setDouble(_speedKey, speed);
  }

  /// Stops playback (recording a note, leaving a preview).
  Future<void> stop() async {
    if (_loadedId != null && _player != null) _positions[_loadedId!] = _p.position;
    playingId = null;
    notifyListeners();
    await _player?.pause();
  }

  /// Forgets a note (a discarded preview file).
  Future<void> release(String id) async {
    _positions.remove(id);
    _durations.remove(id);
    if (_loadedId == id) {
      playingId = null;
      _loadedId = null;
      _loadedPath = null;
      await _player?.stop();
      notifyListeners();
    }
  }
}
