import 'dart:async';

import 'package:mobile/data/repositories/voice/voice_repository.dart';
import 'package:mobile/domain/models/media.dart';
import 'package:mobile/shared/files/attachment_source.dart';

/// A microphone and a player without sound.
class VoiceRepositoryFake implements VoiceRepository {
  /// What was called, in order.
  final calls = <String>[];

  /// The microphone is refused.
  bool isRefused = false;

  /// What [stopRecording] gives.
  VoiceClip clip = const VoiceClip(
    path: 'clip.m4a',
    duration: Duration(seconds: 3),
    peaks: [0.2, 0.8],
  );

  final _playbacks = StreamController<Playback>.broadcast(sync: true);

  @override
  Playback playback = const Playback();

  @override
  Stream<Playback> get playbacks => _playbacks.stream;

  @override
  Stream<double> get levels => const Stream.empty();

  @override
  Future<void> startRecording() async {
    if (isRefused) throw const PermissionRefused();
    calls.add('record');
  }

  @override
  Future<void> pauseRecording() async => calls.add('pause');

  @override
  Future<void> resumeRecording() async => calls.add('resume');

  @override
  Future<VoiceClip?> stopRecording() async {
    calls.add('stop');
    return clip;
  }

  @override
  Future<void> cancelRecording() async => calls.add('cancel');

  @override
  int sizeOf(VoiceClip clip) => 10;

  @override
  Future<void> delete(VoiceClip clip) async => calls.add('delete');

  @override
  Future<VoiceSource> load(String fileId) async =>
      VoiceSource(path: fileId, duration: const Duration(seconds: 3));

  @override
  Future<void> toggle(String id, VoiceSource source) async {
    calls.add('toggle $id');
    playback = Playback(id: id, isPlaying: true, speed: playback.speed);
    _playbacks.add(playback);
  }

  @override
  Future<void> seek(String id, VoiceSource source, Duration to) async =>
      calls.add('seek $id');

  @override
  Future<void> nextSpeed() async => calls.add('speed');

  @override
  Future<void> stop() async => calls.add('stopPlaying');
}
