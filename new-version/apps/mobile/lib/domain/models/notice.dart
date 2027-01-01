/// Recording was switched on or off, and the person hasn't confirmed it.
class RecordingNotice {
  /// Only a pending one is shown.
  const RecordingNotice({
    required this.recordingEnabled,
    required this.changedAt,
  });

  /// Whether calls are recorded now.
  final bool recordingEnabled;

  /// Which change it is; sent back to confirm.
  final DateTime changedAt;
}
