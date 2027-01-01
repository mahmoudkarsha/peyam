import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/voice/voice_repository_local.dart';
import 'package:mobile/data/services/audio.dart';
import 'package:mobile/data/services/chat_store.dart';
import 'package:mobile/data/services/file_transfer.dart';
import 'package:mobile/domain/models/media.dart';
import 'package:mobile/shared/settings/settings_store.dart';
import 'package:mobile/shared/files/attachment_source.dart';

/// Recording voice notes and listening to them.
abstract interface class VoiceRepository {
  /// Starts a recording. Throws [PermissionRefused].
  Future<void> startRecording();

  /// How loud it is now.
  Stream<double> get levels;

  /// Waits.
  Future<void> pauseRecording();

  /// Goes on.
  Future<void> resumeRecording();

  /// Ends the recording; null when there is none.
  Future<VoiceClip?> stopRecording();

  /// Ends it and deletes the file.
  Future<void> cancelRecording();

  /// The size of a recording in bytes.
  int sizeOf(VoiceClip clip);

  /// Deletes a recording that isn't sent.
  Future<void> delete(VoiceClip clip);

  /// A stored note, ready to play. Throws an `ApiError`.
  Future<VoiceSource> load(String fileId);

  /// What the player does now.
  Playback get playback;

  /// Every change of it.
  Stream<Playback> get playbacks;

  /// Plays or pauses a note; another one stops.
  Future<void> toggle(String id, VoiceSource source);

  /// Jumps in a note.
  Future<void> seek(String id, VoiceSource source, Duration to);

  /// 1, 1.5, 2 and again.
  Future<void> nextSpeed();

  /// Stops playing.
  Future<void> stop();
}

/// The speeds of listening.
const voiceSpeeds = [1.0, 1.5, 2.0];

/// The bars of a waveform.
const waveBars = 44;

/// The voice repository.
final voiceRepositoryProvider = Provider<VoiceRepository>((ref) {
  final repository = VoiceRepositoryLocal(
    recorder: ref.watch(recorderProvider),
    player: ref.watch(playerProvider),
    decoder: ref.watch(audioDecoderProvider),
    transfer: ref.watch(fileTransferProvider),
    directory: chatCacheDirectory,
    settings: ref.watch(settingsStoreProvider),
  );
  ref.onDispose(repository.dispose);
  return repository;
});
