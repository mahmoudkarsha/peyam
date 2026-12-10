import 'dart:async';
import 'dart:io';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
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
          appBar: viewerAppBar(),
          body: PhotoView(imageProvider: CachedNetworkImageProvider(url, headers: api.mediaHeaders)),
        ),
      )),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(14),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxHeight: 320, minWidth: 120),
          child: CachedNetworkImage(
            imageUrl: url,
            httpHeaders: api.mediaHeaders,
            fit: BoxFit.cover,
            placeholder: (_, _) => const SizedBox(width: 200, height: 160, child: Center(child: CircularProgressIndicator(strokeWidth: 2))),
            errorWidget: (_, _, _) => const SizedBox(width: 200, height: 120, child: Icon(LucideIcons.imageOff)),
          ),
        ),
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
        decoration: BoxDecoration(color: Colors.black87, borderRadius: BorderRadius.circular(14)),
        child: Stack(alignment: Alignment.center, children: [
          Container(
            width: 52,
            height: 52,
            decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.2), shape: BoxShape.circle),
            child: const Icon(Icons.play_arrow_rounded, color: Colors.white, size: 34),
          ),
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
      appBar: viewerAppBar(title: widget.file.name),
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
            decoration: BoxDecoration(color: widget.color.withValues(alpha: 0.12), borderRadius: BorderRadius.circular(12)),
            child: _progress == null
                ? Icon(LucideIcons.fileText, color: widget.color, size: 20)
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

/// Dark app bar for the full-screen image and video viewers. The back arrow gets an explicit
/// white colour because the app's icon-button theme (muted foreground) otherwise wins over
/// the app bar's foreground, and the themed bottom border is dropped on black.
PreferredSizeWidget viewerAppBar({String? title}) => AppBar(
      backgroundColor: Colors.black,
      foregroundColor: Colors.white,
      shape: const Border(),
      leading: const BackButton(color: Colors.white),
      title: title == null ? null : Text(title, maxLines: 1, overflow: TextOverflow.ellipsis),
    );
