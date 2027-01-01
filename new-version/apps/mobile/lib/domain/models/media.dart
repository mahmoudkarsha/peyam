/// A finished recording.
class VoiceClip {
  /// A file on the phone.
  const VoiceClip({
    required this.path,
    required this.duration,
    required this.peaks,
  });

  /// Where it is.
  final String path;

  /// How long it is.
  final Duration duration;

  /// The bars of its waveform, 0 to 1.
  final List<double> peaks;
}

/// A voice note that can be played.
class VoiceSource {
  /// Without peaks the waveform stays flat.
  const VoiceSource({required this.path, this.peaks, this.duration});

  /// The file on the phone.
  final String path;

  /// The bars of its waveform, if the phone could read them.
  final List<double>? peaks;

  /// How long it is, if known.
  final Duration? duration;
}

/// What the one player of voice notes does now.
class Playback {
  /// Nothing plays at first.
  const Playback({
    this.id,
    this.isPlaying = false,
    this.position = Duration.zero,
    this.duration,
    this.speed = 1,
  });

  /// The note that is loaded.
  final String? id;

  /// It is playing.
  final bool isPlaying;

  /// Where it is.
  final Duration position;

  /// How long it is.
  final Duration? duration;

  /// 1, 1.5 or 2.
  final double speed;

  /// A copy.
  Playback copyWith({
    bool? isPlaying,
    Duration? position,
    Duration? duration,
    double? speed,
  }) => Playback(
    id: id,
    isPlaying: isPlaying ?? this.isPlaying,
    position: position ?? this.position,
    duration: duration ?? this.duration,
    speed: speed ?? this.speed,
  );
}
