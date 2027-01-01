import 'dart:async';
import 'dart:io';
import 'dart:math';

import 'package:mobile/data/repositories/voice/voice_repository.dart';
import 'package:mobile/data/services/audio.dart';
import 'package:mobile/data/services/file_transfer.dart';
import 'package:mobile/domain/models/media.dart';
import 'package:mobile/shared/files/file_types.dart';
import 'package:mobile/shared/settings/settings_store.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:mobile/shared/files/attachment_source.dart';

/// [VoiceRepository] with the phone's recorder and player.
class VoiceRepositoryLocal implements VoiceRepository {
  /// `directory` is the cache of the chats.
  VoiceRepositoryLocal({
    required this._recorder,
    required this._player,
    required this._decoder,
    required this._transfer,
    required this._directory,
    required this._settings,
  }) {
    _playback = Playback(speed: _settings.getDouble(voiceSpeedKey) ?? 1);
  }

  final Recorder _recorder;
  final Player _player;
  final AudioDecoder _decoder;
  final FileTransfer _transfer;
  final Future<Directory> Function() _directory;
  final SharedPreferencesWithCache _settings;

  final _levels = StreamController<double>.broadcast();
  final _playbacks = StreamController<Playback>.broadcast(sync: true);
  final _heard = <double>[];
  final _watch = Stopwatch();
  final _positions = <String, Duration>{};
  StreamSubscription<double>? _level;
  final _subscriptions = <StreamSubscription<Object?>>[];
  late Playback _playback;
  String? _path;
  String? _loaded;

  @override
  Stream<double> get levels => _levels.stream;

  @override
  Playback get playback => _playback;

  @override
  Stream<Playback> get playbacks => _playbacks.stream;

  void _emit(Playback next) {
    _playback = next;
    if (!_playbacks.isClosed) _playbacks.add(next);
  }

  @override
  Future<void> startRecording() async {
    await stop();
    if (!await _recorder.allowed()) throw const PermissionRefused();
    final path =
        '${(await _directory()).path}/pending/'
        '${DateTime.now().microsecondsSinceEpoch}/voice.m4a';
    await File(path).parent.create(recursive: true);
    await _recorder.start(path);
    _path = path;
    _heard.clear();
    _watch
      ..reset()
      ..start();
    _level = _recorder.levels().listen((level) {
      if (!_watch.isRunning) return;
      _heard.add(level);
      _levels.add(level);
    });
  }

  @override
  Future<void> pauseRecording() async {
    _watch.stop();
    await _recorder.pause();
  }

  @override
  Future<void> resumeRecording() async {
    await _recorder.resume();
    _watch.start();
  }

  @override
  Future<VoiceClip?> stopRecording() async {
    final path = _path;
    if (path == null) return null;
    _path = null;
    _watch.stop();
    await _level?.cancel();
    await _recorder.stop();
    return VoiceClip(
      path: path,
      duration: _watch.elapsed,
      peaks: bars(_heard, waveBars),
    );
  }

  @override
  Future<void> cancelRecording() async {
    final clip = await stopRecording();
    if (clip != null) await delete(clip);
  }

  @override
  int sizeOf(VoiceClip clip) {
    final file = File(clip.path);
    return file.existsSync() ? file.lengthSync() : 0;
  }

  @override
  Future<void> delete(VoiceClip clip) async {
    if (_loaded == clip.path) await stop();
    final file = File(clip.path);
    if (file.existsSync()) await file.delete();
  }

  @override
  Future<VoiceSource> load(String fileId) async {
    final base = '${(await _directory()).path}/voice/${safeName(fileId)}';
    final raw = '$base.audio';
    final wav = '$base.wav';
    if (!File(raw).existsSync()) {
      await _transfer.download(await _transfer.contentLink(fileId), raw);
    }
    final decoded = await _decoder.decode(raw, wav, waveBars);
    return decoded == null
        ? VoiceSource(path: raw)
        : VoiceSource(
            path: wav,
            peaks: decoded.peaks,
            duration: decoded.duration,
          );
  }

  Future<void> _open(String id, VoiceSource source, Duration at) async {
    if (_subscriptions.isEmpty) {
      _subscriptions
        ..add(
          _player.positions.listen((position) {
            if (!_playback.isPlaying) return;
            final loaded = _playback.id;
            if (loaded != null) _positions[loaded] = position;
            _emit(_playback.copyWith(position: position));
          }),
        )
        ..add(
          _player.completed.listen((_) {
            final loaded = _playback.id;
            if (loaded != null) _positions[loaded] = Duration.zero;
            _emit(
              _playback.copyWith(isPlaying: false, position: Duration.zero),
            );
            unawaited(_player.pause());
            unawaited(_player.seek(Duration.zero));
          }),
        );
    }
    final duration = await _player.open(source.path, at);
    await _player.setSpeed(_playback.speed);
    _loaded = source.path;
    _emit(
      Playback(
        id: id,
        position: at,
        duration: source.duration ?? duration,
        speed: _playback.speed,
      ),
    );
  }

  @override
  Future<void> toggle(String id, VoiceSource source) async {
    if (_playback.id == id && _playback.isPlaying) {
      _emit(_playback.copyWith(isPlaying: false));
      return _player.pause();
    }
    if (_playback.id != id) {
      await _player.pause();
      await _open(id, source, _positions[id] ?? Duration.zero);
    }
    _emit(_playback.copyWith(isPlaying: true));
    _player.play();
  }

  @override
  Future<void> seek(String id, VoiceSource source, Duration to) async {
    _positions[id] = to;
    if (_playback.id != id) {
      await _open(id, source, to);
    } else {
      await _player.seek(to);
      _emit(_playback.copyWith(position: to));
    }
  }

  @override
  Future<void> nextSpeed() async {
    final next =
        voiceSpeeds[(voiceSpeeds.indexOf(_playback.speed) + 1) %
            voiceSpeeds.length];
    _emit(_playback.copyWith(speed: next));
    await _settings.setDouble(voiceSpeedKey, next);
    if (_loaded != null) await _player.setSpeed(next);
  }

  @override
  Future<void> stop() async {
    if (!_playback.isPlaying) return;
    _emit(_playback.copyWith(isPlaying: false));
    await _player.pause();
  }

  /// [count] averages of the levels, with the loudest one at full height.
  static List<double> bars(List<double> levels, int count) {
    if (levels.isEmpty) return List.filled(count, 0.08);
    final size = levels.length / count;
    final averages = List.generate(count, (i) {
      final from = (i * size).floor();
      final to = min(levels.length, max(from + 1, ((i + 1) * size).floor()));
      final part = levels.sublist(from, max(from + 1, to));
      return part.reduce((a, b) => a + b) / part.length;
    });
    final loudest = max(averages.reduce(max), 0.5);
    return [for (final a in averages) max(0.08, min(1.0, a / loudest))];
  }

  /// Frees the streams.
  Future<void> dispose() async {
    await _level?.cancel();
    for (final subscription in _subscriptions) {
      await subscription.cancel();
    }
    await _levels.close();
    await _playbacks.close();
  }
}
