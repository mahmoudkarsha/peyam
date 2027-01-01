import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/l10n/app_localizations.dart';
import 'package:mobile/ui/core/themes/app_sizes.dart';
import 'package:mobile/ui/core/themes/app_theme.dart';
import 'package:mobile/ui/core/ui/chat_texts.dart';
import 'package:mobile/ui/core/ui/error_texts.dart';
import 'package:mobile/ui/core/ui/voice_scope.dart';
import 'package:mobile/ui/messages/view_models/chat_view_model.dart';
import 'package:mobile/shared/files/attachment_source.dart';
import 'package:mobile/ui/core/ui/read_only_scope.dart';

/// The same choice as the web app's.
const _emojis =
    '😀 😁 😂 🤣 😊 😍 😘 😎 🤩 🙂 😉 😇 🤗 🤔 😐 😴 😢 😭 😡 😱 🥳 🤝 👍 👎 👏 '
    '🙏 💪 👌 ✌️ 🤞 👋 🙌 ❤️ 🧡 💛 💚 💙 💜 🖤 💔 🔥 ⭐ ✨ 🎉 🎁 ☕ 🌹 🌸 🌙 ☀️ '
    '⚡ ✅ ❌ ❓ ❗ 💯 📌 📎 📷 🎤 🎵 📅 ⏰ 🚗 ✈️ 🏠';

/// The row under the messages: writing, attaching and recording.
class Composer extends ConsumerStatefulWidget {
  /// Of the conversation with this ID.
  const Composer({required this.conversationId, super.key});

  /// Which one.
  final String conversationId;

  @override
  ConsumerState<Composer> createState() => _ComposerState();
}

class _ComposerState extends ConsumerState<Composer> {
  final _text = TextEditingController();
  final _focus = FocusNode();
  bool _emoji = false;

  void _toggleEmoji() {
    setState(() => _emoji = !_emoji);
    if (_emoji) {
      _focus.unfocus();
    } else {
      _focus.requestFocus();
    }
  }

  void _insert(String emoji) {
    final value = _text.value;
    final selection = value.selection.isValid
        ? value.selection
        : TextSelection.collapsed(offset: value.text.length);
    _text.value = TextEditingValue(
      text: value.text.replaceRange(selection.start, selection.end, emoji),
      selection: TextSelection.collapsed(
        offset: selection.start + emoji.length,
      ),
    );
    setState(() {});
  }

  ChatViewModel get _actions =>
      ref.read(chatViewModelProvider(widget.conversationId).notifier);

  @override
  void dispose() {
    _text.dispose();
    _focus.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final l10n = AppLocalizations.of(context);
    final messenger = ScaffoldMessenger.of(context);
    final value = _text.text.trim();
    if (value.isEmpty) return;
    final editing =
        ref.read(chatViewModelProvider(widget.conversationId)).editing != null;
    if (!editing) {
      _text.clear();
      setState(() {});
      _actions.typing(isTyping: false);
    }
    try {
      await _actions.submit(value);
      if (editing) {
        _text.clear();
        if (mounted) setState(() {});
      }
    } on Exception catch (error) {
      messenger.showSnackBar(SnackBar(content: Text(failureText(l10n, error))));
    }
  }

  Future<void> _attach() async {
    final l10n = AppLocalizations.of(context);
    final messenger = ScaffoldMessenger.of(context);
    final source = await showModalBottomSheet<AttachmentSource>(
      context: context,
      useRootNavigator: true,
      builder: (context) => SafeArea(
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              for (final (value, icon, label) in [
                (
                  AttachmentSource.camera,
                  Icons.photo_camera_outlined,
                  l10n.fromCamera,
                ),
                (
                  AttachmentSource.gallery,
                  Icons.photo_outlined,
                  l10n.fromGallery,
                ),
                (
                  AttachmentSource.files,
                  Icons.insert_drive_file_outlined,
                  l10n.fromFiles,
                ),
              ])
                ListTile(
                  leading: Icon(icon),
                  title: Text(label),
                  onTap: () => Navigator.pop(context, value),
                ),
            ],
          ),
        ),
      ),
    );
    if (source == null || !mounted) return;
    try {
      final result = await _actions.attach(source);
      if (result.tooLarge.isNotEmpty) {
        messenger.showSnackBar(
          SnackBar(
            content: Text(l10n.fileTooLargeFor(formatSize(result.limit!))),
          ),
        );
      }
    } on PermissionRefused {
      messenger.showSnackBar(SnackBar(content: Text(l10n.permissionRefused)));
    } on Exception catch (error) {
      messenger.showSnackBar(SnackBar(content: Text(failureText(l10n, error))));
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final state = ref.watch(chatViewModelProvider(widget.conversationId));
    ref.listen(
      chatViewModelProvider(widget.conversationId)
          .select((s) => (s.editing?.id, s.replyTo?.id)),
      (previous, next) {
        if (next.$1 != previous?.$1) {
          _text.text =
              ref
                  .read(chatViewModelProvider(widget.conversationId))
                  .editing
                  ?.text ??
              '';
          setState(() {});
        }
        if (next.$1 != null || next.$2 != null) _focus.requestFocus();
      },
    );

    final isReadOnly = ReadOnlyScope.of(context);
    if (isReadOnly || !(state.conversation?.canWrite ?? false)) {
      return Padding(
        padding: const EdgeInsets.all(Space.m),
        child: Text(
          isReadOnly ? l10n.readOnlyHint : l10n.channelReadOnly,
          textAlign: TextAlign.center,
          style: context.texts.bodySmall,
        ),
      );
    }
    final editing = state.editing;
    final about = editing ?? state.replyTo;
    final hasText = _text.text.trim().isNotEmpty;

    final input = Row(
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        if (editing == null)
          IconButton(
            tooltip: l10n.attachFile,
            icon: const Icon(Icons.attach_file),
            onPressed: _attach,
          ),
        Expanded(
          child: TextField(
            controller: _text,
            focusNode: _focus,
            minLines: 1,
            maxLines: 5,
            maxLength: 10000,
            textCapitalization: TextCapitalization.sentences,
            textDirection: hasText ? directionOf(_text.text) : null,
            decoration: InputDecoration(
              hintText: l10n.writeMessage,
              counterText: '',
              isDense: true,
            ),
            onTap: () {
              if (_emoji) setState(() => _emoji = false);
            },
            onChanged: (value) {
              if (editing == null) {
                _actions.typing(isTyping: value.isNotEmpty);
              }
              setState(() {});
            },
          ),
        ),
        IconButton(
          tooltip: l10n.emojiButton,
          icon: Icon(
            _emoji ? Icons.keyboard_outlined : Icons.emoji_emotions_outlined,
          ),
          onPressed: _toggleEmoji,
        ),
        if (hasText || editing != null)
          IconButton.filled(
            tooltip: editing == null ? l10n.sendButton : l10n.saveButton,
            icon: Icon(editing == null ? Icons.send : Icons.check),
            onPressed: hasText ? _submit : null,
          )
        else
          IconButton(
            tooltip: l10n.likeButton,
            icon: const Icon(Icons.thumb_up_outlined),
            onPressed: () => unawaited(_actions.like()),
          ),
      ],
    );
    final voice = VoiceScope.of(context)?.composer;

    return Padding(
      padding: const EdgeInsets.all(Space.s),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (about != null)
            Row(
              spacing: Space.s,
              children: [
                Icon(editing == null ? Icons.reply : Icons.edit_outlined),
                Expanded(
                  child: Text(
                    '${editing == null ? l10n.replyingTo(about.sender.name) : l10n.editingMessage}'
                    '\n${previewOf(l10n, about)}',
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: context.texts.bodySmall,
                  ),
                ),
                IconButton(
                  tooltip: l10n.cancelButton,
                  icon: const Icon(Icons.close),
                  onPressed: () {
                    if (editing != null) {
                      _actions.edit(null);
                    } else {
                      _actions.reply(null);
                    }
                  },
                ),
              ],
            ),
          voice == null
              ? input
              : voice(
                  input: input,
                  canRecord: !hasText && editing == null,
                  onSend: (recording) =>
                      unawaited(_actions.sendVoice(recording)),
                ),
          if (_emoji)
            SizedBox(
              height: 232,
              child: GridView.extent(
                maxCrossAxisExtent: 56,
                children: [
                  for (final emoji in _emojis.split(' '))
                    InkWell(
                      onTap: () => _insert(emoji),
                      child: Center(
                        child: Text(
                          emoji,
                          style: const TextStyle(fontSize: 24),
                        ),
                      ),
                    ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}
