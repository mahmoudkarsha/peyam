import 'dart:async';
import 'dart:io';

import 'package:clock/clock.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/ui/core/ui/app_screen.dart';
import 'package:mobile/ui/core/ui/error_texts.dart';
import 'package:mobile/ui/core/ui/message_view.dart';
import 'package:mobile/ui/messages/view_models/chat_view_model.dart';
import 'package:video_player/video_player.dart';

/// Saves a file, or hands it to another app, and says what went wrong.
Future<void> handOver(
  BuildContext context,
  WidgetRef ref,
  FileRef file, {
  required bool isSave,
}) async {
  final l10n = AppLocalizations.of(context);
  final messenger = ScaffoldMessenger.of(context);
  final actions = ref.read(fileActionsProvider);
  try {
    if (!isSave) {
      await actions.share(file);
    } else if (await actions.save(file)) {
      messenger.showSnackBar(SnackBar(content: Text(l10n.fileSaved)));
    }
  } on Exception catch (error) {
    messenger.showSnackBar(SnackBar(content: Text(failureText(l10n, error))));
  }
}

List<Widget> _buttons(BuildContext context, WidgetRef ref, FileRef file) {
  final l10n = AppLocalizations.of(context);
  return [
    for (final (isSave, icon, label) in [
      (true, Icons.download, l10n.saveFile),
      (false, Icons.share, l10n.shareFile),
    ])
      IconButton(
        tooltip: label,
        icon: Icon(icon),
        onPressed: () => handOver(context, ref, file, isSave: isSave),
      ),
  ];
}

/// A photo in full size, to zoom into.
class PictureScreen extends ConsumerWidget {
  /// Of a photo.
  const PictureScreen({required this.file, super.key});

  /// Which file.
  final FileRef file;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final path = ref.watch(mediaProvider(file.id));
    return AppScreen(
      title: l10n.messagePhoto,
      actions: _buttons(context, ref, file),
      body: switch (path) {
        AsyncValue(value: final path?) => SizedBox.expand(
          child: InteractiveViewer(
            maxScale: 5,
            child: Image.file(File(path), semanticLabel: file.name),
          ),
        ),
        AsyncValue(isLoading: true) => const LoadingView(),
        _ => MessageView.loadFailed(
          context,
          onRetry: () => ref.invalidate(mediaProvider(file.id)),
        ),
      },
    );
  }
}

/// Plays a video from a link of its own. The link works for some minutes: when
/// the player can't go on after that, it gets a new one and goes on where it was.
class VideoScreen extends ConsumerStatefulWidget {
  /// Of a video.
  const VideoScreen({required this.file, super.key});

  /// Which file.
  final FileRef file;

  @override
  ConsumerState<VideoScreen> createState() => _VideoScreenState();
}

class _VideoScreenState extends ConsumerState<VideoScreen> {
  VideoPlayerController? _player;
  String? _link;
  bool _failed = false;
  bool _wasPlaying = true;
  Duration _position = Duration.zero;
  DateTime _openedAt = clock.now();

  /// A player that fails earlier has a broken file, not an old link.
  static const _linkWorks = Duration(minutes: 1);

  Future<void> _open(String link) async {
    _link = link;
    _openedAt = clock.now();
    final before = _player;
    final player = VideoPlayerController.networkUrl(Uri.parse(link));
    _player = player;
    unawaited(before?.dispose());
    try {
      await player.initialize();
      if (_position > Duration.zero) await player.seekTo(_position);
      if (_wasPlaying) await player.play();
      player.addListener(_follow);
    } on Exception {
      _failed = true;
    }
    if (mounted) setState(() {});
  }

  /// An error resets what the player says, so where it was is kept here.
  void _follow() {
    final value = _player?.value;
    if (value == null) return;
    if (!value.hasError) {
      _position = value.position;
      _wasPlaying = value.isPlaying;
      return;
    }
    _player?.removeListener(_follow);
    if (clock.now().difference(_openedAt) < _linkWorks) {
      setState(() => _failed = true);
    } else {
      unawaited(_renew());
    }
  }

  Future<void> _renew() async {
    try {
      final link = await ref.refresh(videoLinkProvider(widget.file.id).future);
      if (mounted) await _open(link);
    } on Exception {
      if (mounted) setState(() => _failed = true);
    }
  }

  @override
  void dispose() {
    unawaited(_player?.dispose());
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final link = ref.watch(videoLinkProvider(widget.file.id));
    if (link.value case final value? when _link == null) {
      unawaited(_open(value));
    }
    final player = _player;
    return AppScreen(
      title: l10n.messageVideo,
      actions: _buttons(context, ref, widget.file),
      body: _failed || link.hasError
          ? MessageView(icon: Icons.videocam_off, text: l10n.videoFailed)
          : player == null || !player.value.isInitialized
          ? const LoadingView()
          : ValueListenableBuilder(
              valueListenable: player,
              builder: (context, value, _) => Column(
                children: [
                  Expanded(
                    child: Center(
                      child: AspectRatio(
                        aspectRatio: value.aspectRatio,
                        child: VideoPlayer(player),
                      ),
                    ),
                  ),
                  VideoProgressIndicator(player, allowScrubbing: true),
                  IconButton(
                    tooltip: value.isPlaying
                        ? l10n.pauseButton
                        : l10n.playButton,
                    iconSize: 40,
                    icon: Icon(
                      value.isPlaying ? Icons.pause : Icons.play_arrow,
                    ),
                    onPressed: () => unawaited(
                      value.isPlaying ? player.pause() : player.play(),
                    ),
                  ),
                ],
              ),
            ),
    );
  }
}
