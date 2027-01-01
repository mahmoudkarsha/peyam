import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/voice/voice_repository.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/domain/models/media.dart';
import 'package:mobile/shared/files/attachment_source.dart';

/// Where a recording is.
enum RecordingPhase {
  /// Nothing is recorded.
  idle,

  /// The microphone records.
  recording,

  /// It waits.
  paused,

  /// It is done, and can be heard before it is sent.
  review,
}

/// The recording of a voice note.
class RecordingState {
  /// Nothing at first.
  const RecordingState({
    this.phase = RecordingPhase.idle,
    this.elapsed = Duration.zero,
    this.levels = const [],
    this.clip,
  });

  /// Where it is.
  final RecordingPhase phase;

  /// How long it records.
  final Duration elapsed;

  /// The newest levels, the last one last.
  final List<double> levels;

  /// The finished recording.
  final VoiceClip? clip;
}

/// Shorter recordings are a slip of the finger.
const _shortest = Duration(milliseconds: 600);

/// A recording stops here by itself, and waits to be sent.
const longestRecording = Duration(minutes: 10);

/// Records a voice note.
class RecordingViewModel extends Notifier<RecordingState> {
  late VoiceRepository _voice;
  Timer? _clock;
  StreamSubscription<double>? _levels;
  Future<void>? _starting;

  @override
  RecordingState build() {
    _voice = ref.watch(voiceRepositoryProvider);
    ref.onDispose(() {
      _stopListening();
      unawaited(_voice.cancelRecording());
    });
    return const RecordingState();
  }

  void _stopListening() {
    _clock?.cancel();
    unawaited(_levels?.cancel());
    _levels = null;
  }

  RecordingState _with({
    RecordingPhase? phase,
    Duration? elapsed,
    List<double>? levels,
  }) => RecordingState(
    phase: phase ?? state.phase,
    elapsed: elapsed ?? state.elapsed,
    levels: levels ?? state.levels,
    clip: state.clip,
  );

  /// Starts. Throws [PermissionRefused].
  Future<void> start() =>
      _starting ??= _start().whenComplete(() => _starting = null);

  Future<void> _start() async {
    if (state.phase != RecordingPhase.idle) return;
    await _voice.startRecording();
    state = const RecordingState(phase: RecordingPhase.recording);
    _levels = _voice.levels.listen((level) {
      final kept = [...state.levels, level];
      state = _with(levels: kept.skip(kept.length > 40 ? 1 : 0).toList());
    });
    _clock = Timer.periodic(const Duration(milliseconds: 200), (_) {
      if (state.phase != RecordingPhase.recording) return;
      final elapsed = state.elapsed + const Duration(milliseconds: 200);
      state = _with(elapsed: elapsed);
      if (elapsed >= longestRecording) unawaited(review());
    });
  }

  /// Waits.
  Future<void> pause() async {
    await _voice.pauseRecording();
    state = _with(phase: RecordingPhase.paused);
  }

  /// Goes on.
  Future<void> resume() async {
    await _voice.resumeRecording();
    state = _with(phase: RecordingPhase.recording);
  }

  /// Ends it, to be heard before it is sent.
  Future<void> review() async {
    await _starting;
    _stopListening();
    final clip = await _voice.stopRecording();
    state = clip == null
        ? const RecordingState()
        : RecordingState(
            phase: RecordingPhase.review,
            elapsed: clip.duration,
            clip: clip,
          );
  }

  /// Throws it away.
  Future<void> discard() async {
    await _starting;
    _stopListening();
    final clip = state.clip;
    state = const RecordingState();
    if (clip != null) {
      await _voice.delete(clip);
    } else {
      await _voice.cancelRecording();
    }
  }

  /// The file to send; null when it was too short.
  Future<Attachment?> take() async {
    await _starting;
    if (state.phase != RecordingPhase.review) await review();
    final clip = state.clip;
    if (clip == null) return null;
    await _voice.stop();
    state = const RecordingState();
    if (clip.duration < _shortest) {
      await _voice.delete(clip);
      return null;
    }
    return Attachment(
      path: clip.path,
      name: 'voice.m4a',
      contentType: 'audio/mp4',
      sizeBytes: _voice.sizeOf(clip),
    );
  }
}

/// The view model of the recorder.
final recordingViewModelProvider =
    NotifierProvider.autoDispose<RecordingViewModel, RecordingState>(
      RecordingViewModel.new,
    );

/// A stored note, loaded when it is first shown.
final voiceSourceProvider = FutureProvider.autoDispose
    .family<VoiceSource, String>(
      (ref, fileId) => ref.watch(voiceRepositoryProvider).load(fileId),
    );

/// What the player does, and what the person tells it.
class PlayerViewModel extends Notifier<Playback> {
  @override
  Playback build() {
    final voice = ref.watch(voiceRepositoryProvider);
    final subscription = voice.playbacks.listen((next) => state = next);
    ref.onDispose(subscription.cancel);
    return voice.playback;
  }

  /// Plays or pauses.
  Future<void> toggle(String id, VoiceSource source) =>
      ref.read(voiceRepositoryProvider).toggle(id, source);

  /// Jumps.
  Future<void> seek(String id, VoiceSource source, Duration to) =>
      ref.read(voiceRepositoryProvider).seek(id, source, to);

  /// The next speed.
  Future<void> nextSpeed() => ref.read(voiceRepositoryProvider).nextSpeed();
}

/// The view model of the player.
final playerViewModelProvider = NotifierProvider<PlayerViewModel, Playback>(
  PlayerViewModel.new,
);
