import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/routing/routes.dart';
import 'package:mobile/ui/core/themes/app_sizes.dart';
import 'package:mobile/ui/core/themes/app_theme.dart';
import 'package:mobile/ui/core/ui/avatar.dart';
import 'package:mobile/ui/core/ui/call_scope.dart';
import 'package:mobile/ui/core/ui/chat_texts.dart';
import 'package:mobile/ui/core/ui/dates.dart';
import 'package:mobile/ui/core/ui/error_texts.dart';
import 'package:mobile/ui/core/ui/message_view.dart';
import 'package:mobile/ui/messages/view_models/chat_view_model.dart';
import 'package:mobile/ui/messages/widgets/composer.dart';
import 'package:mobile/ui/messages/widgets/media_screens.dart';
import 'package:mobile/ui/messages/widgets/message_bubble.dart';
import 'package:mobile/ui/core/ui/read_only_scope.dart';

/// One conversation: its messages and the row to write.
class ChatScreen extends ConsumerStatefulWidget {
  /// Of the conversation with this ID.
  const ChatScreen({required this.conversationId, super.key});

  /// Which one.
  final String conversationId;

  @override
  ConsumerState<ChatScreen> createState() => _ChatScreenState();
}

class _ChatScreenState extends ConsumerState<ChatScreen> {
  final _scroll = ScrollController();
  bool _away = false;

  ChatViewModel get _actions =>
      ref.read(chatViewModelProvider(widget.conversationId).notifier);

  @override
  void initState() {
    super.initState();
    _scroll.addListener(() {
      if (_scroll.position.extentAfter < 400) unawaited(_actions.loadOlder());
      // The list is reversed: the newest message is at offset 0.
      final away = _scroll.position.pixels > 300;
      if (away != _away) setState(() => _away = away);
    });
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  Delivery _delivery(Conversation conversation, Message message) {
    if (message.number <= (conversation.readByAllNumber ?? 0)) {
      return Delivery.read;
    }
    if (message.number <= (conversation.deliveredToAllNumber ?? 0)) {
      return Delivery.delivered;
    }
    return Delivery.sent;
  }

  Future<void> _messageActions(
    Conversation conversation,
    Message message, {
    required bool isMine,
  }) async {
    final l10n = AppLocalizations.of(context);
    final messenger = ScaffoldMessenger.of(context);
    unawaited(HapticFeedback.selectionClick());
    final file = message.file;
    final text = message.text;
    // Deleting still works after the plan has ended; writing doesn't.
    final isReadOnly = ReadOnlyScope.of(context);
    final choice = await showModalBottomSheet<String>(
      context: context,
      useRootNavigator: true,
      builder: (context) => SafeArea(
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              for (final (value, icon, label) in [
                if (conversation.canWrite && !isReadOnly)
                  ('reply', Icons.reply, l10n.reply),
                if (text != null && text.isNotEmpty)
                  ('copy', Icons.copy, l10n.copyText),
                if (isMine && !isReadOnly && message.type == MessageType.text)
                  ('edit', Icons.edit_outlined, l10n.editMessage),
                if (file != null) ('save', Icons.download, l10n.saveFile),
                if (file != null) ('share', Icons.share, l10n.shareFile),
                if (isMine || conversation.canManage)
                  ('delete', Icons.delete_outline, l10n.deleteButton),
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
    if (choice == null || !mounted) return;
    switch (choice) {
      case 'reply':
        _actions.reply(message);
      case 'copy':
        await Clipboard.setData(ClipboardData(text: text!));
        messenger.showSnackBar(SnackBar(content: Text(l10n.copied)));
      case 'edit':
        _actions.edit(message);
      case 'save':
        await handOver(context, ref, file!, isSave: true);
      case 'share':
        await handOver(context, ref, file!, isSave: false);
      case 'delete':
        final sure = await showDialog<bool>(
          context: context,
          builder: (context) => AlertDialog.adaptive(
            title: Text(l10n.deleteMessageConfirm),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(context, false),
                child: Text(l10n.cancelButton),
              ),
              TextButton(
                onPressed: () => Navigator.pop(context, true),
                child: Text(l10n.deleteButton),
              ),
            ],
          ),
        );
        if (sure != true) return;
        try {
          await _actions.delete(message.id);
        } on Exception catch (error) {
          messenger.showSnackBar(
            SnackBar(content: Text(failureText(l10n, error))),
          );
        }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final state = ref.watch(chatViewModelProvider(widget.conversationId));
    final conversation = state.conversation;
    if (conversation == null) {
      return Scaffold(
        appBar: AppBar(),
        body: Center(
          child: SingleChildScrollView(child: MessageView.notFound(context)),
        ),
      );
    }
    final isDirect = conversation.type == ConversationType.direct;

    final String status;
    if (state.typing.isNotEmpty) {
      status = isDirect ? l10n.typing : l10n.typingOne(state.typing.first.name);
    } else if (!state.isConnected) {
      status = l10n.connecting;
    } else if (isDirect) {
      status = presenceText(
        l10n,
        isOnline: state.isOnline,
        lastSeen: state.lastSeen,
      );
    } else {
      status = l10n.memberCount(conversation.memberCount);
    }

    return Scaffold(
      appBar: AppBar(
        titleSpacing: 0,
        toolbarHeight: MediaQuery.textScalerOf(context).scale(kToolbarHeight),
        title: Semantics(
          button: true,
          hint: l10n.conversationInfo,
          child: InkWell(
            onTap: () =>
                context.go(Routes.conversationInfo(widget.conversationId)),
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: Sizes.touchTarget),
              child: Row(
                spacing: Space.s,
                children: [
                  Avatar(
                    name: conversation.title,
                    pictureId: conversation.picture,
                    isOnline: state.isOnline,
                    radius: 18,
                  ),
                  Expanded(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          conversation.title,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: context.texts.titleMedium,
                        ),
                        Semantics(
                          liveRegion: state.typing.isNotEmpty,
                          child: Text(
                            status,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: context.texts.bodySmall,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
        actions: [
          ?CallScope.of(context)?.buttons(conversation),
          if (isDirect)
            IconButton(
              tooltip: l10n.poke,
              icon: const Icon(Icons.waving_hand_outlined),
              onPressed: () async {
                final messenger = ScaffoldMessenger.of(context);
                final sent = await _actions.poke();
                messenger.showSnackBar(
                  SnackBar(
                    content: Text(
                      sent ? l10n.pokeSent : l10n.errorNoConnection,
                    ),
                  ),
                );
              },
            ),
        ],
      ),
      body: SafeArea(
        top: false,
        child: Column(
          children: [
            ?CallScope.of(context)?.banner(conversation),
            Expanded(
              child: Stack(
                children: [
                  Positioned.fill(
                    child: _messages(context, state, conversation),
                  ),
                  if (_away)
                    PositionedDirectional(
                      end: Space.m,
                      bottom: Space.s,
                      child: FloatingActionButton.small(
                        heroTag: null,
                        tooltip: l10n.jumpToNewest,
                        onPressed: () => unawaited(
                          _scroll.animateTo(
                            0,
                            duration: const Duration(milliseconds: 250),
                            curve: Curves.easeOutCubic,
                          ),
                        ),
                        child: const Icon(Icons.arrow_downward),
                      ),
                    ),
                ],
              ),
            ),
            Composer(conversationId: widget.conversationId),
          ],
        ),
      ),
    );
  }

  Widget _messages(
    BuildContext context,
    ChatState state,
    Conversation conversation,
  ) {
    final l10n = AppLocalizations.of(context);
    final history = state.history;
    final messages = history.messages;
    final outbox = state.outbox;
    if (messages.isEmpty && outbox.isEmpty) {
      if (history.failed) {
        return Center(
          child: SingleChildScrollView(
            child: MessageView.loadFailed(
              context,
              onRetry: () => unawaited(_actions.load()),
            ),
          ),
        );
      }
      if (!history.isLoaded) return const LoadingView();
      return Center(
        child: SingleChildScrollView(
          child: MessageView(
            icon: Icons.chat_bubble_outline,
            text: l10n.noMessages,
          ),
        ),
      );
    }
    final isGroup = conversation.type != ConversationType.direct;
    final count = outbox.length + messages.length + 1;
    return ListView.builder(
      controller: _scroll,
      reverse: true,
      keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
      padding: const EdgeInsets.symmetric(vertical: Space.s),
      itemCount: count,
      itemBuilder: (context, index) {
        if (index < outbox.length) {
          final item = outbox[outbox.length - 1 - index];
          return _OutgoingBubble(
            key: ValueKey(item.clientMessageId),
            item: item,
            part: state.uploads[item.clientMessageId],
            onRetry: () => unawaited(_actions.retry(item.clientMessageId)),
            onDiscard: () => unawaited(_actions.discard(item.clientMessageId)),
          );
        }
        if (index == count - 1) {
          return history.isLoading
              ? const LoadingView()
              : history.hasMore
              ? Center(
                  child: TextButton(
                    onPressed: () => unawaited(_actions.loadOlder()),
                    child: Text(l10n.loadOlder),
                  ),
                )
              : _Pill(l10n.conversationStart);
        }
        final at = messages.length - 1 - (index - outbox.length);
        final message = messages[at];
        final before = at > 0 ? messages[at - 1] : null;
        final day = message.createdAt.toLocal();
        final previous = before?.createdAt.toLocal();
        final newDay =
            previous == null ||
            DateUtils.dateOnly(previous) != DateUtils.dateOnly(day);
        final isMine = message.sender.userId == state.userId;
        Widget bubble = MessageBubble(
          message: message,
          isMine: isMine,
          showSender:
              isGroup &&
              !isMine &&
              (newDay || before?.sender.userId != message.sender.userId),
          delivery: isMine ? _delivery(conversation, message) : null,
          onActions: () =>
              unawaited(_messageActions(conversation, message, isMine: isMine)),
        );
        if (conversation.canWrite &&
            !ReadOnlyScope.of(context) &&
            !message.isDeleted &&
            message.call == null) {
          bubble = Dismissible(
            key: ValueKey('swipe ${message.id}'),
            direction: DismissDirection.startToEnd,
            dismissThresholds: const {DismissDirection.startToEnd: 0.25},
            confirmDismiss: (_) async {
              _actions.reply(message);
              return false;
            },
            background: const Align(
              alignment: AlignmentDirectional.centerStart,
              child: Padding(
                padding: EdgeInsets.all(Space.m),
                child: Icon(Icons.reply),
              ),
            ),
            child: bubble,
          );
        }
        return Column(
          key: ValueKey(message.id),
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [if (newDay) _Pill(formatDate(l10n, day)), bubble],
        );
      },
    );
  }
}

class _Pill extends StatelessWidget {
  const _Pill(this.text);

  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.all(Space.s),
    child: Text(
      text,
      textAlign: TextAlign.center,
      style: context.texts.bodySmall,
    ),
  );
}

class _OutgoingBubble extends StatelessWidget {
  const _OutgoingBubble({
    required this.item,
    required this.part,
    required this.onRetry,
    required this.onDiscard,
    super.key,
  });

  final Outgoing item;

  /// How much of its file is sent; null while none goes out.
  final double? part;
  final VoidCallback onRetry;
  final VoidCallback onDiscard;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final failed = item.state == OutgoingState.failed;
    final color = failed
        ? context.colors.onErrorContainer
        : bubbleColor(context, isMine: true);
    final file = item.file;
    final state = switch (item.state) {
      OutgoingState.waiting => l10n.statusWaiting,
      OutgoingState.sending => l10n.statusSending,
      OutgoingState.checking => l10n.statusChecking,
      OutgoingState.failed =>
        item.errorCode == 'FILE_REJECTED'
            ? l10n.fileRefused
            : codeText(l10n, item.errorCode),
    };
    return BubbleFrame(
      isMine: true,
      isError: failed,
      children: [
        if (item.text case final text?)
          Text(text, style: context.texts.bodyMedium?.copyWith(color: color))
        else if (item.type == MessageType.like)
          Text('👍', style: context.texts.displaySmall),
        if (file != null)
          Text(
            item.type == MessageType.voice
                ? l10n.messageVoice
                : '${file.name} · ${formatSize(file.sizeBytes)}',
            style: context.texts.bodyMedium?.copyWith(color: color),
          ),
        Row(
          mainAxisSize: MainAxisSize.min,
          spacing: Space.xs,
          children: [
            Icon(
              failed ? Icons.error_outline : Icons.schedule,
              size: 16,
              color: color,
            ),
            Flexible(
              child: Semantics(
                liveRegion: failed,
                child: Text(
                  state,
                  style: context.texts.bodySmall?.copyWith(color: color),
                ),
              ),
            ),
          ],
        ),
        if (part case final part?) ...[
          LinearProgressIndicator(value: part, color: color),
          Text(
            l10n.uploadPercent((part * 100).round()),
            style: context.texts.bodySmall?.copyWith(color: color),
          ),
        ],
        Wrap(
          children: [
            if (failed)
              TextButton(
                onPressed: onRetry,
                style: TextButton.styleFrom(foregroundColor: color),
                child: Text(l10n.screenTryAgain),
              ),
            // While the message itself goes out, it can't be taken back.
            if (item.state != OutgoingState.sending || part != null)
              TextButton(
                onPressed: onDiscard,
                style: TextButton.styleFrom(foregroundColor: color),
                child: Text(
                  item.state == OutgoingState.sending
                      ? l10n.cancelButton
                      : l10n.discardMessage,
                ),
              ),
          ],
        ),
      ],
    );
  }
}
