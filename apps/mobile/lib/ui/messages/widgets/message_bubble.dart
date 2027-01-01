import 'dart:io';

import 'package:flutter/gestures.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/shared/files/file_opening.dart';
import 'package:mobile/shared/links.dart';
import 'package:mobile/ui/core/themes/app_sizes.dart';
import 'package:mobile/ui/core/themes/app_theme.dart';
import 'package:mobile/ui/core/ui/chat_texts.dart';
import 'package:mobile/ui/core/ui/error_texts.dart';
import 'package:mobile/ui/core/ui/voice_scope.dart';
import 'package:mobile/ui/messages/view_models/chat_view_model.dart';
import 'package:mobile/ui/messages/widgets/media_screens.dart';
import 'package:url_launcher/url_launcher.dart';

/// Where an own message got to.
enum Delivery {
  /// The API has it.
  sent,

  /// All others got it.
  delivered,

  /// All others read it.
  read,
}

/// The frame of a message: at the end for own ones, at the start for others.
class BubbleFrame extends StatelessWidget {
  /// [children] stand under each other.
  const BubbleFrame({
    required this.isMine,
    required this.children,
    this.onLongPress,
    this.isError = false,
    super.key,
  });

  /// Own messages are at the end.
  final bool isMine;

  /// What is in it.
  final List<Widget> children;

  /// Opens what can be done with it.
  final VoidCallback? onLongPress;

  /// It couldn't be sent.
  final bool isError;

  @override
  Widget build(BuildContext context) {
    final color = isError
        ? context.colors.errorContainer
        : isMine
        ? context.colors.secondaryContainer
        : context.colors.surfaceContainerHigh;
    return Align(
      alignment: isMine
          ? AlignmentDirectional.centerEnd
          : AlignmentDirectional.centerStart,
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxWidth: MediaQuery.sizeOf(context).width.clamp(0, 600) * 0.85,
        ),
        child: Padding(
          padding: const EdgeInsets.symmetric(
            horizontal: Space.s,
            vertical: Space.xs / 2,
          ),
          child: Material(
            color: color,
            borderRadius: BorderRadius.circular(Sizes.cardCorner),
            child: InkWell(
              borderRadius: BorderRadius.circular(Sizes.cardCorner),
              onLongPress: onLongPress,
              child: Padding(
                padding: const EdgeInsets.all(Space.s),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  spacing: Space.xs,
                  children: children,
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// The colour of text on a message.
Color bubbleColor(BuildContext context, {required bool isMine}) =>
    isMine ? context.colors.onSecondaryContainer : context.colors.onSurface;

/// A stored message.
class MessageBubble extends StatelessWidget {
  /// [delivery] only for own messages.
  const MessageBubble({
    required this.message,
    required this.isMine,
    required this.showSender,
    required this.onActions,
    this.delivery,
    super.key,
  });

  /// The message.
  final Message message;

  /// The person wrote it.
  final bool isMine;

  /// In a group, the first of somebody's messages says who wrote it.
  final bool showSender;

  /// Opens what can be done with it.
  final VoidCallback onActions;

  /// Where it got to.
  final Delivery? delivery;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final color = bubbleColor(context, isMine: isMine);
    final small = context.texts.bodySmall?.copyWith(color: color);
    final file = message.file;
    final text = message.text;

    if (message.call case final call?) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(Space.s),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            spacing: Space.s,
            children: [
              ExcludeSemantics(
                child: Icon(
                  call.missed
                      ? Icons.call_missed
                      : call.video
                      ? Icons.videocam_outlined
                      : Icons.call_outlined,
                  size: 18,
                ),
              ),
              Flexible(
                child: Text(
                  '${callText(l10n, call, isMine: isMine)} · '
                  '${formatTime(context, message.createdAt)}',
                  style: context.texts.bodySmall,
                ),
              ),
            ],
          ),
        ),
      );
    }

    return BubbleFrame(
      isMine: isMine,
      onLongPress: message.isDeleted ? null : onActions,
      children: [
        if (showSender)
          Text(
            message.sender.name,
            style: context.texts.labelLarge?.copyWith(color: color),
          ),
        if (message.replyTo case final quote? when !message.isDeleted)
          _QuoteBox(quote: quote, color: color),
        if (message.isDeleted)
          Text(
            l10n.messageDeleted,
            style: context.texts.bodyMedium?.copyWith(
              color: color,
              fontStyle: FontStyle.italic,
            ),
          )
        else ...[
          if (file != null) _content(context, file, color),
          if (message.type == MessageType.like)
            Text(
              '👍',
              semanticsLabel: l10n.likeButton,
              style: context.texts.displaySmall,
            ),
          if (message.type == MessageType.unknown && text == null)
            Text(
              l10n.messageUnknown,
              style: context.texts.bodyMedium?.copyWith(color: color),
            ),
          if (text != null && text.isNotEmpty) LinkText(text, color: color),
        ],
        Wrap(
          spacing: Space.xs,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            if (message.editedAt != null && !message.isDeleted)
              Text(l10n.messageEdited, style: small),
            Text(formatTime(context, message.createdAt), style: small),
            if (delivery case final delivery?)
              Icon(
                delivery == Delivery.sent ? Icons.check : Icons.done_all,
                size: 16,
                color: delivery == Delivery.read
                    ? context.colors.primary
                    : color,
                semanticLabel: switch (delivery) {
                  Delivery.sent => l10n.statusSent,
                  Delivery.delivered => l10n.statusDelivered,
                  Delivery.read => l10n.statusRead,
                },
              ),
          ],
        ),
      ],
    );
  }

  Widget _content(BuildContext context, FileRef file, Color color) {
    if (message.type == MessageType.image) return PictureThumbnail(file: file);
    if (message.type == MessageType.video) return VideoThumbnail(file: file);
    if (message.type == MessageType.voice ||
        message.type == MessageType.audio) {
      final note = VoiceScope.of(context)?.note;
      if (note != null) {
        return note(message.id, file.id, color);
      }
    }
    return Row(
      mainAxisSize: MainAxisSize.min,
      spacing: Space.s,
      children: [
        Flexible(
          child: _FileContent(file: file, color: color),
        ),
        IconButton(
          tooltip: AppLocalizations.of(context).fileActions(file.name),
          color: color,
          icon: const Icon(Icons.more_horiz),
          onPressed: onActions,
        ),
      ],
    );
  }
}

/// A file that isn't shown in the chat: a tap loads it and opens it in another
/// app.
class _FileContent extends ConsumerStatefulWidget {
  const _FileContent({required this.file, required this.color});

  final FileRef file;
  final Color color;

  @override
  ConsumerState<_FileContent> createState() => _FileContentState();
}

class _FileContentState extends ConsumerState<_FileContent> {
  /// How much is loaded; null while nothing is loading.
  double? _part;

  Future<void> _open() async {
    if (_part != null) return;
    final l10n = AppLocalizations.of(context);
    final messenger = ScaffoldMessenger.of(context);
    final files = ref.read(fileActionsProvider);
    void say(String text) =>
        messenger.showSnackBar(SnackBar(content: Text(text)));
    setState(() => _part = 0);
    try {
      final String path;
      try {
        path = await files.load(
          widget.file,
          onProgress: (part) {
            if (mounted) setState(() => _part = part);
          },
        );
      } finally {
        if (mounted) setState(() => _part = null);
      }
      // The person may have left the chat meanwhile.
      if (!mounted) return;
      switch (await files.open(path, widget.file)) {
        case FileOpening.opened:
          break;
        case FileOpening.noApp:
          say(l10n.fileNoApp);
        case FileOpening.failed:
          say(l10n.fileNotOpened);
      }
    } on Exception catch (error) {
      say(failureText(l10n, error));
    }
  }

  @override
  Widget build(BuildContext context) {
    final style = context.texts.bodyMedium?.copyWith(color: widget.color);
    return InkWell(
      onTap: _open,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: Sizes.touchTarget),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          spacing: Space.s,
          children: [
            if (_part case final part?)
              SizedBox.square(
                dimension: 24,
                child: CircularProgressIndicator(
                  value: part == 0 ? null : part,
                  color: widget.color,
                  semanticsLabel: AppLocalizations.of(context).screenLoading,
                ),
              )
            else
              Icon(Icons.insert_drive_file_outlined, color: widget.color),
            Flexible(
              child: Text(
                '${widget.file.name}\n${formatSize(widget.file.sizeBytes)}',
                style: style,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _QuoteBox extends StatelessWidget {
  const _QuoteBox({required this.quote, required this.color});

  final Quote quote;
  final Color color;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final sender = quote.sender;
    final text = sender == null
        ? l10n.quoteUnavailable
        : quote.text ?? typeName(l10n, quote.type);
    return Container(
      padding: const EdgeInsetsDirectional.only(start: Space.s),
      decoration: BoxDecoration(
        border: BorderDirectional(start: BorderSide(color: color, width: 2)),
      ),
      child: Text(
        sender == null ? text : '${sender.name}: $text',
        maxLines: 2,
        overflow: TextOverflow.ellipsis,
        style: context.texts.bodySmall?.copyWith(color: color),
      ),
    );
  }
}

/// A text of a person, with links that open in the phone's own apps.
class LinkText extends StatefulWidget {
  /// Only `http`, `https` and `mailto` are links.
  const LinkText(this.text, {required this.color, super.key});

  /// What they wrote.
  final String text;

  /// Its colour.
  final Color color;

  @override
  State<LinkText> createState() => _LinkTextState();
}

class _LinkTextState extends State<LinkText> {
  final _taps = <TapGestureRecognizer>[];

  void _drop() {
    for (final tap in _taps) {
      tap.dispose();
    }
    _taps.clear();
  }

  @override
  void dispose() {
    _drop();
    super.dispose();
  }

  Future<void> _open(Uri link) async {
    final l10n = AppLocalizations.of(context);
    final messenger = ScaffoldMessenger.of(context);
    var opened = false;
    try {
      opened = await launchUrl(link, mode: LaunchMode.externalApplication);
    } on Exception {
      opened = false;
    }
    if (!opened) {
      messenger.showSnackBar(SnackBar(content: Text(l10n.linkNotOpened)));
    }
  }

  @override
  Widget build(BuildContext context) {
    _drop();
    return Text.rich(
      TextSpan(
        children: [
          for (final (:text, :link) in linkParts(widget.text))
            link == null
                ? TextSpan(text: text)
                : TextSpan(
                    text: text,
                    style: context.texts.bodyLarge?.copyWith(
                      color: widget.color,
                      decoration: TextDecoration.underline,
                    ),
                    recognizer: (_taps..add(TapGestureRecognizer())).last
                      ..onTap = () => _open(link),
                  ),
        ],
      ),
      textDirection: directionOf(widget.text),
      // A few emoji and nothing else are shown large.
      style:
          (isEmojiOnly(widget.text)
                  ? context.texts.displaySmall
                  : context.texts.bodyLarge)
              ?.copyWith(color: widget.color),
    );
  }
}

/// A small picture of a message; a tap shows it in full size.
class PictureThumbnail extends ConsumerWidget {
  /// Of a photo.
  const PictureThumbnail({required this.file, super.key});

  /// Which file.
  final FileRef file;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final path = ref.watch(mediaProvider(file.id));
    return Semantics(
      button: true,
      image: true,
      label: l10n.messagePhoto,
      child: InkWell(
        onTap: () => Navigator.of(context, rootNavigator: true).push(
          MaterialPageRoute<void>(builder: (_) => PictureScreen(file: file)),
        ),
        child: SizedBox(
          width: 220,
          height: 220,
          child: switch (path) {
            AsyncValue(value: final path?) => ClipRRect(
              borderRadius: BorderRadius.circular(Sizes.corner),
              child: Image.file(
                File(path),
                fit: BoxFit.cover,
                cacheWidth: 660,
                excludeFromSemantics: true,
                errorBuilder: (_, _, _) =>
                    const Icon(Icons.broken_image_outlined, size: 48),
              ),
            ),
            AsyncValue(isLoading: true) => const Center(
              child: CircularProgressIndicator.adaptive(),
            ),
            _ => const Icon(Icons.broken_image_outlined, size: 48),
          },
        ),
      ),
    );
  }
}

/// Stands for a video; a tap plays it.
class VideoThumbnail extends StatelessWidget {
  /// Of a video.
  const VideoThumbnail({required this.file, super.key});

  /// Which file.
  final FileRef file;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return Semantics(
      button: true,
      label: '${l10n.playButton}: ${l10n.messageVideo}',
      excludeSemantics: true,
      onTap: () => _play(context),
      child: InkWell(
        onTap: () => _play(context),
        child: Container(
          width: 220,
          height: 124,
          decoration: BoxDecoration(
            color: context.colors.inverseSurface,
            borderRadius: BorderRadius.circular(Sizes.corner),
          ),
          child: Icon(
            Icons.play_circle_outline,
            color: context.colors.onInverseSurface,
            size: 48,
          ),
        ),
      ),
    );
  }

  void _play(BuildContext context) => Navigator.of(
    context,
    rootNavigator: true,
  ).push(MaterialPageRoute<void>(builder: (_) => VideoScreen(file: file)));
}
