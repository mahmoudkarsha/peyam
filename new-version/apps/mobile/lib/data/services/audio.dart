import 'dart:async';
import 'dart:io';
import 'dart:math';

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:just_audio/just_audio.dart';
import 'package:record/record.dart';

/// The microphone of the phone.
class Recorder {
  AudioRecorder? _recorder;

  AudioRecorder get _r => _recorder ??= AudioRecorder();

  /// Asks for the microphone when it is needed the first time.
  Future<bool> allowed() => _r.hasPermission();

  /// Records an M4A file at [path].
  Future<void> start(String path) =>
      _r.start(const RecordConfig(bitRate: 64000, numChannels: 1), path: path);

  /// How loud it is, 0.05 to 1, several times a second.
  Stream<double> levels() => _r
      .onAmplitudeChanged(const Duration(milliseconds: 60))
      .map(
        (a) => a.current.isFinite
            ? max(0.05, min(1, (a.current + 45) / 45)).toDouble()
            : 0.05,
      );

  /// Waits.
  Future<void> pause() => _r.pause();

  /// Goes on.
  Future<void> resume() => _r.resume();

  /// Ends the file.
  Future<void> stop() => _r.stop();

  /// Frees the microphone.
  Future<void> dispose() async {
    await _recorder?.dispose();
    _recorder = null;
  }
}

/// The one player of voice notes.
class Player {
  AudioPlayer? _player;

  AudioPlayer get _p => _player ??= AudioPlayer();

  /// Where it is.
  Stream<Duration> get positions => _p.positionStream;

  /// True once at the end of a file.
  Stream<void> get completed => _p.processingStateStream.where(
    (state) => state == ProcessingState.completed,
  );

  /// Loads a file and gives its length.
  Future<Duration?> open(String path, Duration at) =>
      _p.setFilePath(path, initialPosition: at);

  /// Plays; returns at once.
  void play() => unawaited(_p.play());

  /// Stops where it is.
  Future<void> pause() => _p.pause();

  /// Jumps.
  Future<void> seek(Duration to) => _p.seek(to);

  /// How fast.
  Future<void> setSpeed(double speed) => _p.setSpeed(speed);

  /// Frees the player.
  Future<void> dispose() async {
    await _player?.dispose();
    _player = null;
  }
}

/// Reads the waveform and length of a recording, which Android can do for every
/// format, also the ones of browsers. Elsewhere there is none.
class AudioDecoder {
  static const _channel = MethodChannel('app/audio');

  /// Writes a seekable copy to [wavPath] and gives the bars and the length.
  Future<({List<double> peaks, Duration duration})?> decode(
    String path,
    String wavPath,
    int bars,
  ) async {
    if (!Platform.isAndroid) return null;
    try {
      final result = await _channel.invokeMapMethod<String, Object?>('decode', {
        'path': path,
        'wavPath': wavPath,
        'bars': bars,
      });
      if (result == null) return null;
      return (
        peaks: (result['peaks']! as List).cast<double>(),
        duration: Duration(milliseconds: result['durationMs']! as int),
      );
    } on PlatformException {
      return null;
    }
  }
}

/// The recorder; tests override it.
final recorderProvider = Provider<Recorder>((ref) {
  final recorder = Recorder();
  ref.onDispose(recorder.dispose);
  return recorder;
});

/// The player; tests override it.
final playerProvider = Provider<Player>((ref) {
  final player = Player();
  ref.onDispose(player.dispose);
  return player;
});

/// The decoder; tests override it.
final audioDecoderProvider = Provider<AudioDecoder>((ref) => AudioDecoder());
