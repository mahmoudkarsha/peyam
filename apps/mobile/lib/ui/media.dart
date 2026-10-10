import 'dart:async';
import 'dart:io';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:just_audio/just_audio.dart';
import 'package:open_filex/open_filex.dart';
import 'package:path_provider/path_provider.dart';
import 'package:photo_view/photo_view.dart';
import 'package:video_player/video_player.dart';

import '../core/models.dart';
import '../state/session.dart';
import 'common.dart';

/// Authenticated image thumbnail; tap opens a zoomable viewer.
class ImageContent extends ConsumerWidget {
  const ImageContent({super.key, required this.file});
  final FileRef file;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final api = ref.watch(sessionProvider.select((s) => s.api))!;
    final url = api.fileUrl(file.fileId);
    return GestureDetector(
      onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(
        builder: (_) => Scaffold(
          backgroundColor: Colors.black,
          appBar: AppBar(backgroundColor: Colors.black, foregroundColor: Colors.white),
          body: PhotoView(imageProvider: CachedNetworkImageProvider(url, headers: api.mediaHeaders)),
        ),
      )),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(10),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxHeight: 320, minWidth: 120),
          child: CachedNetworkImage(
            imageUrl: url,
            httpHeaders: api.mediaHeaders,
            fit: BoxFit.cover,
            placeholder: (_, _) => const SizedBox(width: 200, height: 160, child: Center(child: CircularProgressIndicator(strokeWidth: 2))),
            errorWidget: (_, _, _) => const SizedBox(width: 200, height: 120, child: Icon(Icons.broken_image_outlined)),
          ),
        ),
      ),
    );
  }
}

/// Inline audio / voice-note player (streams with the bearer header).
class AudioContent extends ConsumerStatefulWidget {
  const AudioContent({super.key, required this.file, required this.color});
  final FileRef file;
  final Color color;
  @override
  ConsumerState<AudioContent> createState() => _AudioContentState();
}

class _AudioContentState extends ConsumerState<AudioContent> {
  final _player = AudioPlayer();
  bool _loaded = false;

  @override
  void dispose() {
    _player.dispose();
    super.dispose();
  }

  Future<void> _toggle() async {
    if (!_loaded) {
      final api = ref.read(sessionProvider).api!;
      await _player.setAudioSource(AudioSource.uri(Uri.parse(api.fileUrl(widget.file.fileId)), headers: api.mediaHeaders));
      _loaded = true;
    }
    if (_player.playing) {
      await _player.pause();
    } else {
      if (_player.processingState == ProcessingState.completed) await _player.seek(Duration.zero);
      await _player.play();
    }
  }

  String _fmt(Duration d) => '${d.inMinutes}:${(d.inSeconds % 60).toString().padLeft(2, '0')}';

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: 240,
      child: StreamBuilder<PlayerState>(
        stream: _player.playerStateStream,
        builder: (_, snap) {
          final playing = snap.data?.playing == true && snap.data?.processingState != ProcessingState.completed;
          return Row(children: [
            IconButton(onPressed: _toggle, icon: Icon(playing ? Icons.pause_circle_filled : Icons.play_circle_fill, size: 36, color: widget.color)),
            Expanded(
              child: StreamBuilder<Duration>(
                stream: _player.positionStream,
                builder: (_, pos) {
                  final total = _player.duration ?? Duration.zero;
                  final p = pos.data ?? Duration.zero;
                  return Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
                    LinearProgressIndicator(
                      value: total.inMilliseconds == 0 ? 0 : (p.inMilliseconds / total.inMilliseconds).clamp(0, 1),
                      color: widget.color,
                      backgroundColor: widget.color.withValues(alpha: 0.25),
                    ),
                    const SizedBox(height: 4),
                    Text(total == Duration.zero ? fileSize(widget.file.size) : '${_fmt(p)} / ${_fmt(total)}',
                        style: TextStyle(fontSize: 11, color: widget.color)),
                  ]);
                },
              ),
            ),
          ]);
        },
      ),
    );
  }
}

/// Video: thumbnail card, opens a full-screen player.
class VideoContent extends ConsumerWidget {
  const VideoContent({super.key, required this.file, required this.color});
  final FileRef file;
  final Color color;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return InkWell(
      onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => _VideoScreen(file: file))),
      child: Container(
        width: 220,
        height: 140,
        decoration: BoxDecoration(color: Colors.black87, borderRadius: BorderRadius.circular(10)),
        child: Stack(alignment: Alignment.center, children: [
          const Icon(Icons.play_circle_fill, color: Colors.white, size: 56),
          PositionedDirectional(bottom: 6, start: 8, child: Text(fileSize(file.size), style: const TextStyle(color: Colors.white70, fontSize: 11))),
        ]),
      ),
    );
  }
}

class _VideoScreen extends ConsumerStatefulWidget {
  const _VideoScreen({required this.file});
  final FileRef file;
  @override
  ConsumerState<_VideoScreen> createState() => _VideoScreenState();
}

class _VideoScreenState extends ConsumerState<_VideoScreen> {
  late final VideoPlayerController _c;

  @override
  void initState() {
    super.initState();
    final api = ref.read(sessionProvider).api!;
    _c = VideoPlayerController.networkUrl(Uri.parse(api.fileUrl(widget.file.fileId)), httpHeaders: api.mediaHeaders)
      ..initialize().then((_) {
        if (mounted) setState(() {});
        _c.play();
      });
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(backgroundColor: Colors.black, foregroundColor: Colors.white, title: Text(widget.file.name)),
      body: Center(
        child: _c.value.isInitialized
            ? GestureDetector(
                onTap: () => setState(() => _c.value.isPlaying ? _c.pause() : _c.play()),
                child: AspectRatio(aspectRatio: _c.value.aspectRatio, child: VideoPlayer(_c)),
              )
            : const CircularProgressIndicator(),
      ),
    );
  }
}

/// Any other file: download (with auth) to the cache and open with the system viewer.
class FileContent extends ConsumerStatefulWidget {
  const FileContent({super.key, required this.file, required this.color});
  final FileRef file;
  final Color color;
  @override
  ConsumerState<FileContent> createState() => _FileContentState();
}

class _FileContentState extends ConsumerState<FileContent> {
  double? _progress;

  Future<void> _open() async {
    final api = ref.read(sessionProvider).api!;
    final dir = await getTemporaryDirectory();
    final path = '${dir.path}${Platform.pathSeparator}${widget.file.fileId}-${widget.file.name}';
    if (!File(path).existsSync()) {
      setState(() => _progress = 0);
      try {
        await api.dio.download('/files/${widget.file.fileId}', path,
            options: Options(headers: api.mediaHeaders),
            onReceiveProgress: (r, t) => setState(() => _progress = t > 0 ? r / t : null));
      } finally {
        if (mounted) setState(() => _progress = null);
      }
    }
    await OpenFilex.open(path);
  }

  @override
  Widget build(BuildContext context) {
    final t = ref.watch(tProvider);
    return InkWell(
      onTap: _progress == null ? _open : null,
      child: SizedBox(
        width: 240,
        child: Row(children: [
          Container(
            width: 42,
            height: 42,
            decoration: BoxDecoration(color: widget.color.withValues(alpha: 0.15), borderRadius: BorderRadius.circular(10)),
            child: _progress == null
                ? Icon(Icons.insert_drive_file_outlined, color: widget.color)
                : Padding(padding: const EdgeInsets.all(10), child: CircularProgressIndicator(value: _progress, strokeWidth: 2, color: widget.color)),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(widget.file.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontWeight: FontWeight.w600, color: widget.color)),
              Text('${fileSize(widget.file.size)} · ${t('message.download')}', style: TextStyle(fontSize: 12, color: widget.color.withValues(alpha: 0.8))),
            ]),
          ),
        ]),
      ),
    );
  }
}
