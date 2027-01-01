import 'dart:async';
import 'dart:io';

import 'package:mobile/data/services/audio.dart';

/// A microphone that writes a small file.
class RecorderFake implements Recorder {
  final _levels = StreamController<double>.broadcast(sync: true);

  /// The person allows the microphone.
  bool isAllowed = true;

  /// What was called, in order.
  final calls = <String>[];

  /// How loud it is now.
  void hear(double level) => _levels.add(level);

  @override
  Future<bool> allowed() async => isAllowed;

  @override
  Future<void> start(String path) async {
    calls.add('start');
    File(path).writeAsStringSync('sound');
  }

  @override
  Stream<double> levels() => _levels.stream;

  @override
  Future<void> pause() async => calls.add('pause');

  @override
  Future<void> resume() async => calls.add('resume');

  @override
  Future<void> stop() async => calls.add('stop');

  @override
  Future<void> dispose() async {}
}

/// A player that a test drives by hand.
class PlayerFake implements Player {
  final _positions = StreamController<Duration>.broadcast(sync: true);
  final _completed = StreamController<void>.broadcast(sync: true);

  /// What was called, in order.
  final calls = <String>[];

  /// The player is somewhere in the file.
  void at(Duration position) => _positions.add(position);

  /// The file is at its end.
  void finish() => _completed.add(null);

  @override
  Stream<Duration> get positions => _positions.stream;

  @override
  Stream<void> get completed => _completed.stream;

  @override
  Future<Duration?> open(String path, Duration at) async {
    calls.add('open ${path.split('/').last} ${at.inSeconds}');
    return const Duration(seconds: 30);
  }

  @override
  void play() => calls.add('play');

  @override
  Future<void> pause() async => calls.add('pause');

  @override
  Future<void> seek(Duration to) async => calls.add('seek ${to.inSeconds}');

  @override
  Future<void> setSpeed(double speed) async => calls.add('speed $speed');

  @override
  Future<void> dispose() async {}
}

/// A decoder that reads what the test says.
class AudioDecoderFake implements AudioDecoder {
  /// Null as on a phone that cannot read it.
  ({List<double> peaks, Duration duration})? result;

  @override
  Future<({List<double> peaks, Duration duration})?> decode(
    String path,
    String wavPath,
    int bars,
  ) async => result;
}
