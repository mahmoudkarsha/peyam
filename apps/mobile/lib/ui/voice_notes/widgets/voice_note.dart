import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/media.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/ui/core/themes/app_sizes.dart';
import 'package:mobile/ui/core/themes/app_theme.dart';
import 'package:mobile/ui/core/ui/chat_texts.dart';
import 'package:mobile/ui/voice_notes/view_models/voice_view_model.dart';
import 'package:mobile/ui/voice_notes/widgets/waveform.dart';

/// A stored voice note or sound: play, waveform, time and speed.
class VoiceNote extends ConsumerWidget {
  /// [color] is the text colour of what it stands on.
  const VoiceNote({
    required this.messageId,
    required this.fileId,
    required this.color,
    super.key,
  });

  /// Which message.
  final String messageId;

  /// Its file.
  final String fileId;

  /// The colour of everything on it.
  final Color color;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final source = ref.watch(voiceSourceProvider(fileId));
    return VoicePlayerRow(
      id: messageId,
      source: source.value,
      failed: source.hasError,
      color: color,
      onRetry: () => ref.invalidate(voiceSourceProvider(fileId)),
    );
  }
}

/// Play, waveform, time and speed of one recording.
class VoicePlayerRow extends ConsumerWidget {
  /// Without a [source] it waits, or offers to try again.
  const VoicePlayerRow({
    required this.id,
    required this.source,
    required this.color,
    this.failed = false,
    this.onRetry,
    super.key,
  });

  /// What the player calls it.
  final String id;

  /// The file, once it is there.
  final VoiceSource? source;

  /// The colour of everything on it.
  final Color color;

  /// It couldn't be loaded.
  final bool failed;

  /// Loads it again.
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final playback = ref.watch(playerViewModelProvider);
    final player = ref.read(playerViewModelProvider.notifier);
    final file = source;
    final isThis = playback.id == id;
    final playing = isThis && playback.isPlaying;
    final duration = file?.duration ?? (isThis ? playback.duration : null);
    final position = isThis ? playback.position : Duration.zero;
    final total = duration?.inMilliseconds ?? 0;
    final speed = playback.speed == 1.5 ? '1.5' : '${playback.speed.toInt()}';

    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        if (failed)
          IconButton(
            tooltip: l10n.screenTryAgain,
            color: color,
            icon: const Icon(Icons.refresh),
            onPressed: onRetry,
          )
        else if (file == null)
          SizedBox.square(
            dimension: Sizes.touchTarget,
            child: Center(
              child: CircularProgressIndicator.adaptive(
                semanticsLabel: l10n.screenLoading,
              ),
            ),
          )
        else
          IconButton(
            tooltip: playing ? l10n.pauseButton : l10n.playButton,
            color: color,
            icon: Icon(playing ? Icons.pause : Icons.play_arrow),
            onPressed: () => unawaited(player.toggle(id, file)),
          ),
        Flexible(
          child: SizedBox(
            width: 110,
            child: Waveform(
              peaks: file?.peaks ?? List.filled(30, 0.3),
              progress: total == 0 ? 0 : position.inMilliseconds / total,
              played: color,
              rest: color.withValues(alpha: 0.4),
              label: l10n.voicePosition,
              value: formatDuration(position),
              onSeek: file == null || total == 0
                  ? null
                  : (part) => unawaited(
                      player.seek(
                        id,
                        file,
                        Duration(milliseconds: (part * total).round()),
                      ),
                    ),
            ),
          ),
        ),
        const SizedBox(width: Space.xs),
        Flexible(
          child: Text(
            formatDuration(
              position > Duration.zero ? position : duration ?? Duration.zero,
            ),
            maxLines: 1,
            style: context.texts.bodyMedium?.copyWith(color: color),
          ),
        ),
        TextButton(
          style: TextButton.styleFrom(
            foregroundColor: color,
            minimumSize: const Size.square(Sizes.touchTarget),
            padding: EdgeInsets.zero,
          ),
          onPressed: () => unawaited(player.nextSpeed()),
          child: Text('$speed×', semanticsLabel: l10n.playbackSpeed(speed)),
        ),
      ],
    );
  }
}
