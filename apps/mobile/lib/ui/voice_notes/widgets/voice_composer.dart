import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/domain/models/media.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/ui/core/themes/app_sizes.dart';
import 'package:mobile/ui/core/themes/app_theme.dart';
import 'package:mobile/ui/core/ui/chat_texts.dart';
import 'package:mobile/ui/voice_notes/view_models/voice_view_model.dart';
import 'package:mobile/ui/voice_notes/widgets/voice_note.dart';
import 'package:mobile/ui/voice_notes/widgets/waveform.dart';
import 'package:mobile/shared/files/attachment_source.dart';

/// How far the finger goes to lock the recording, or to throw it away.
const _lock = 70.0;
const _cancel = 100.0;

/// The row under the messages. While nothing is recorded it shows [input] with
/// the button to record. A tap records hands-free; holding records until the
/// finger lifts, and sliding to the start throws it away, sliding up locks.
class VoiceComposer extends ConsumerStatefulWidget {
  /// [onSend] gets the finished file.
  const VoiceComposer({
    required this.input,
    required this.canRecord,
    required this.onSend,
    super.key,
  });

  /// What stands there otherwise.
  final Widget input;

  /// Whether the button to record is offered.
  final bool canRecord;

  /// Sends a recording.
  final void Function(Attachment recording) onSend;

  @override
  ConsumerState<VoiceComposer> createState() => _VoiceComposerState();
}

class _VoiceComposerState extends ConsumerState<VoiceComposer> {
  bool _holding = false;

  RecordingViewModel get _recorder =>
      ref.read(recordingViewModelProvider.notifier);

  Future<void> _start() async {
    final l10n = AppLocalizations.of(context);
    final messenger = ScaffoldMessenger.of(context);
    try {
      await _recorder.start();
    } on PermissionRefused {
      _holding = false;
      messenger.showSnackBar(SnackBar(content: Text(l10n.microphoneRefused)));
    }
  }

  Future<void> _send() async {
    final l10n = AppLocalizations.of(context);
    final messenger = ScaffoldMessenger.of(context);
    final onSend = widget.onSend;
    final recording = await _recorder.take();
    if (recording == null) {
      messenger.showSnackBar(SnackBar(content: Text(l10n.voiceHoldHint)));
    } else {
      onSend(recording);
    }
  }

  void _release() {
    if (!_holding) return;
    setState(() => _holding = false);
    unawaited(_send());
  }

  void _move(Offset offset) {
    if (!_holding) return;
    final toStart = Directionality.of(context) == TextDirection.rtl
        ? offset.dx
        : -offset.dx;
    if (toStart > _cancel) {
      setState(() => _holding = false);
      unawaited(HapticFeedback.mediumImpact());
      unawaited(_recorder.discard());
    } else if (-offset.dy > _lock) {
      setState(() => _holding = false);
      unawaited(HapticFeedback.selectionClick());
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final recording = ref.watch(recordingViewModelProvider);
    final idle = recording.phase == RecordingPhase.idle;

    final mic = GestureDetector(
      key: const ValueKey('record'),
      excludeFromSemantics: true,
      onTap: () => unawaited(_start()),
      onLongPressStart: (_) {
        setState(() => _holding = true);
        unawaited(HapticFeedback.selectionClick());
        unawaited(_start());
      },
      onLongPressMoveUpdate: (d) => _move(d.offsetFromOrigin),
      onLongPressEnd: (_) => _release(),
      onLongPressCancel: _release,
      child: Semantics(
        button: true,
        label: l10n.recordVoice,
        hint: l10n.voiceHoldHint,
        onTap: () => unawaited(_start()),
        child: SizedBox.square(
          dimension: Sizes.touchTarget,
          child: Icon(
            Icons.mic,
            color: _holding ? context.colors.primary : null,
          ),
        ),
      ),
    );

    final Widget content;
    if (idle) {
      content = widget.input;
    } else if (recording.clip case final clip?) {
      content = Row(
        children: [
          IconButton(
            tooltip: l10n.discardRecording,
            icon: const Icon(Icons.delete_outline),
            onPressed: () => unawaited(_recorder.discard()),
          ),
          Expanded(
            child: Align(
              alignment: AlignmentDirectional.centerStart,
              child: VoicePlayerRow(
                id: 'preview',
                source: VoiceSource(
                  path: clip.path,
                  peaks: clip.peaks,
                  duration: clip.duration,
                ),
                color: context.colors.onSurface,
              ),
            ),
          ),
        ],
      );
    } else {
      content = Row(
        children: [
          if (!_holding)
            IconButton(
              tooltip: l10n.discardRecording,
              icon: const Icon(Icons.delete_outline),
              onPressed: () => unawaited(_recorder.discard()),
            ),
          const SizedBox(width: Space.s),
          Icon(
            Icons.fiber_manual_record,
            size: 14,
            color: context.colors.error,
          ),
          const SizedBox(width: Space.xs),
          Semantics(
            liveRegion: false,
            label: l10n.recording,
            child: Text(formatDuration(recording.elapsed)),
          ),
          const SizedBox(width: Space.s),
          Expanded(
            child: _holding
                ? Text(
                    l10n.slideToCancel,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: context.texts.bodySmall,
                  )
                : Waveform(
                    peaks: recording.levels,
                    progress: 0,
                    played: context.colors.primary,
                    rest: context.colors.primary,
                  ),
          ),
          if (!_holding) ...[
            IconButton(
              tooltip: recording.phase == RecordingPhase.paused
                  ? l10n.resumeRecording
                  : l10n.pauseRecording,
              icon: Icon(
                recording.phase == RecordingPhase.paused
                    ? Icons.fiber_manual_record
                    : Icons.pause,
              ),
              onPressed: () => unawaited(
                recording.phase == RecordingPhase.paused
                    ? _recorder.resume()
                    : _recorder.pause(),
              ),
            ),
            IconButton(
              tooltip: l10n.reviewRecording,
              icon: const Icon(Icons.stop),
              onPressed: () => unawaited(_recorder.review()),
            ),
          ],
        ],
      );
    }

    return Row(
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        Expanded(child: content),
        // The button stays in the tree while it is held.
        if ((idle && widget.canRecord) || _holding)
          mic
        else if (!idle)
          IconButton.filled(
            tooltip: l10n.sendButton,
            icon: const Icon(Icons.send),
            onPressed: () => unawaited(_send()),
          ),
      ],
    );
  }
}
