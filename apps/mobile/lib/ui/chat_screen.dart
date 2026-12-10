import 'dart:async';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:intl/intl.dart' hide TextDirection;
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:mime/mime.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/models.dart';
import '../state/calls.dart';
import '../state/chat.dart';
import '../state/session.dart';
import 'common.dart';
import 'media.dart';
import 'theme.dart';
import 'voice/voice_composer.dart';
import 'voice/voice_player.dart';
import 'voice/voice_recorder.dart';

class ChatScreen extends ConsumerStatefulWidget {
  const ChatScreen({super.key, required this.conversationId});
  final String conversationId;
  @override
  ConsumerState<ChatScreen> createState() => _ChatScreenState();
}

class _ChatScreenState extends ConsumerState<ChatScreen> {
  final _scroll = ScrollController();
  Message? _replyTo;
  Message? _editing;
  bool _awayFromBottom = false;
  late final ChatController _chat = ref.read(chatProvider.notifier);

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _chat.setActive(widget.conversationId));
    _scroll.addListener(() {
      final pos = _scroll.position;
      if (pos.pixels > pos.maxScrollExtent - 300) _chat.loadOlder(widget.conversationId);
      final away = pos.pixels > 400;
      if (away != _awayFromBottom) setState(() => _awayFromBottom = away);
    });
  }

  @override
  void dispose() {
    _chat.setActive(null);
    _scroll.dispose();
    super.dispose();
  }

  void _toBottom() {
    if (_scroll.hasClients) _scroll.animateTo(0, duration: const Duration(milliseconds: 250), curve: Curves.easeOutCubic);
  }

  @override
  Widget build(BuildContext context) {
    final t = ref.watch(tProvider);
    final c = AppColors.of(context);
    final conv = ref.watch(chatProvider.select((s) => s.conversations[widget.conversationId]));
    if (conv == null) {
      return Scaffold(appBar: AppBar(), body: const Center(child: CircularProgressIndicator()));
    }
    final me = ref.watch(sessionProvider.select((s) => s.me!.userId));
    final settings = ref.watch(sessionProvider.select((s) => s.me!.active!.settings));
    final members = ref.watch(chatProvider.select((s) => s.members));
    final peer = conv.peerId(me);
    final presence = ref.watch(chatProvider.select((s) => peer == null ? null : s.presence[peer]));
    final typing = ref.watch(chatProvider.select((s) => s.typing[conv.id]?.keys.toList() ?? const <String>[]));
    final callIdle = ref.watch(callProvider.select((s) => s.status == CallStatus.idle));
    final myCallId = ref.watch(callProvider.select((s) => s.callId));
    final activeCall = ref.watch(callProvider.select((s) => s.active[widget.conversationId]));
    final title = conversationTitle(conv, me, members, t);

    String status;
    Color statusColor = c.mutedForeground;
    if (typing.isNotEmpty) {
      status = conv.isDirect ? t('chat.typing') : t('chat.userTyping', {'name': members[typing.first]?.name ?? ''});
      statusColor = c.primary;
    } else if (conv.isDirect) {
      status = lastSeenLabel(presence, t);
      if (presence?.online == true) statusColor = c.success;
    } else {
      status = t(conv.type == 'channel' ? 'chat.subscribers' : 'chat.members', {'count': conv.memberCount});
    }

    // No calls in channels; group calls need allowGroupCalls.
    final callsShown = settings.allowCalls && (conv.isDirect || (conv.type == 'group' && settings.allowGroupCalls));
    final canCall = callsShown && (!conv.isDirect || peer != null) && callIdle;
    final group = conv.type == 'group';
    final recordedHint = settings.recordCalls ? ' · ${t('call.recordedHint')}' : '';
    final showJoinBanner = group && activeCall != null && activeCall.callId != myCallId;
    void call(bool video) => ref.read(callProvider.notifier).start(conv.id, video);
    return Scaffold(
      backgroundColor: c.chat,
      appBar: AppBar(
        titleSpacing: 0,
        leading: const AppBackButton(),
        title: InkWell(
          key: const Key('chat-header'),
          borderRadius: BorderRadius.circular(Radii.lg),
          onTap: () => context.push('/chat/${conv.id}/info'),
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 4),
            child: Row(children: [
              Avatar(name: title, url: conversationAvatar(conv, me, members), seed: conv.id, online: presence?.online ?? false, size: 38, icon: conversationIcon(conv)),
              const SizedBox(width: 10),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(title, overflow: TextOverflow.ellipsis, style: Theme.of(context).textTheme.titleSmall?.copyWith(fontSize: 15.5)),
                  Text(status, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12.5, color: statusColor)),
                ]),
              ),
            ]),
          ),
        ),
        actions: [
          if (callsShown) ...[
            IconButton(
              key: const Key('call-voice'),
              tooltip: t(group ? 'call.groupVoice' : 'call.voice') + recordedHint,
              onPressed: canCall ? () => call(false) : null,
              icon: const Icon(LucideIcons.phone, size: 20),
            ),
            if (settings.allowVideo)
              IconButton(
                key: const Key('call-video'),
                tooltip: t(group ? 'call.groupVideo' : 'call.video') + recordedHint,
                onPressed: canCall ? () => call(true) : null,
                icon: const Icon(LucideIcons.video, size: 21),
              ),
          ],
          IconButton(
            tooltip: t('chat.info'),
            onPressed: () => context.push('/chat/${conv.id}/info'),
            icon: const Icon(LucideIcons.info, size: 20),
          ),
          const SizedBox(width: 4),
        ],
      ),
      body: Column(children: [
        if (showJoinBanner) JoinCallBanner(call: activeCall, recordCalls: settings.recordCalls, enabled: callIdle),
        Expanded(
          child: Stack(children: [
            _MessageList(
              conv: conv,
              scroll: _scroll,
              onReply: (m) => setState(() {
                _editing = null;
                _replyTo = m;
              }),
              onEdit: (m) => setState(() {
                _replyTo = null;
                _editing = m;
              }),
            ),
            PositionedDirectional(
              end: 14,
              bottom: 12,
              child: AnimatedScale(
                scale: _awayFromBottom ? 1 : 0,
                duration: const Duration(milliseconds: 180),
                curve: Curves.easeOutBack,
                child: Material(
                  color: c.popover,
                  shape: CircleBorder(side: BorderSide(color: c.border)),
                  elevation: 3,
                  shadowColor: Colors.black26,
                  child: IconButton(
                    key: const Key('jump-latest'),
                    tooltip: t('chat.jumpToLatest'),
                    onPressed: _toBottom,
                    icon: Icon(LucideIcons.arrowDown, size: 20, color: c.foreground),
                  ),
                ),
              ),
            ),
          ]),
        ),
        _Composer(
          conv: conv,
          replyTo: _replyTo,
          editing: _editing,
          onCancelContext: () => setState(() {
            _replyTo = null;
            _editing = null;
          }),
          onSent: _toBottom,
        ),
      ]),
    );
  }
}

// ---------------------------------------------------------------------------
// Message list
// ---------------------------------------------------------------------------

sealed class _Row {}

class _DayRow extends _Row {
  _DayRow(this.day);
  final DateTime day;
}

class _BeginningRow extends _Row {}

class _MsgRow extends _Row {
  _MsgRow(this.m, this.grouped);
  final Message m;
  final bool grouped;
}

class _PendingRow extends _Row {
  _PendingRow(this.item);
  final OutboxItem item;
}

class _MessageList extends ConsumerWidget {
  const _MessageList({required this.conv, required this.scroll, required this.onReply, required this.onEdit});
  final Conversation conv;
  final ScrollController scroll;
  final void Function(Message) onReply;
  final void Function(Message) onEdit;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = ref.watch(tProvider);
    final locale = ref.watch(sessionProvider.select((s) => s.translations?.code ?? 'ku'));
    final state = ref.watch(chatProvider.select((s) => s.messages[conv.id]));
    final outbox = ref.watch(chatProvider.select((s) => s.outbox[conv.id] ?? const <OutboxItem>[]));
    final me = ref.watch(sessionProvider.select((s) => s.me!.userId));
    final items = state?.items ?? const <Message>[];

    // Build rows oldest -> newest, then reverse for a bottom-anchored list.
    final rows = <_Row>[];
    if (state != null && state.loaded && !state.hasMore && items.isNotEmpty) rows.add(_BeginningRow());
    DateTime? prevDay;
    Message? prev;
    for (final m in items) {
      final day = DateTime(m.createdAt.year, m.createdAt.month, m.createdAt.day);
      final newDay = prevDay == null || day != prevDay;
      if (newDay) rows.add(_DayRow(day));
      final grouped = !newDay &&
          prev != null &&
          prev.senderId == m.senderId &&
          prev.type != 'system' &&
          prev.type != 'call' &&
          m.createdAt.difference(prev.createdAt).inMinutes < 5;
      rows.add(_MsgRow(m, grouped));
      prevDay = day;
      prev = m;
    }
    rows.addAll(outbox.map(_PendingRow.new));
    final reversed = rows.reversed.toList();

    final others = conv.members.where((x) => x.userId != me).toList();
    String tickFor(Message m) {
      if (others.isEmpty) return 'sent';
      if (others.every((o) => o.readSeq >= m.seq)) return 'read';
      if (others.every((o) => o.deliveredSeq >= m.seq)) return 'delivered';
      return 'sent';
    }

    if (items.isEmpty && (state == null || state.loading)) return const Center(child: CircularProgressIndicator());
    if (items.isEmpty && outbox.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Container(
              width: 56,
              height: 56,
              decoration: BoxDecoration(color: AppColors.of(context).accent, shape: BoxShape.circle),
              child: Icon(LucideIcons.messageCircle, color: AppColors.of(context).primary),
            ),
            const SizedBox(height: 12),
            Text(t('chat.noMessages'), textAlign: TextAlign.center, style: TextStyle(color: AppColors.of(context).mutedForeground)),
          ]),
        ),
      );
    }
    return ListView.builder(
      controller: scroll,
      reverse: true,
      keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
      padding: const EdgeInsets.fromLTRB(10, 8, 10, 8),
      itemCount: reversed.length + (state?.loading == true ? 1 : 0),
      itemBuilder: (_, i) {
        if (i >= reversed.length) {
          return const Padding(padding: EdgeInsets.all(12), child: Center(child: SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2))));
        }
        final row = reversed[i];
        return switch (row) {
          _BeginningRow() => DayPill(text: t('chat.beginning')),
          _DayRow(:final day) => DayPill(text: dayLabel(day, locale, t)),
          _MsgRow(:final m) when m.type == 'call' => CallLogBubble(m: m, isMe: m.senderId == me),
          _MsgRow(:final m) when m.type == 'system' => DayPill(text: m.text ?? ''),
          _MsgRow(:final m, :final grouped) => MessageBubble(
              key: ValueKey(m.id),
              m: m,
              conv: conv,
              isMe: m.senderId == me,
              grouped: grouped,
              tick: m.senderId == me ? tickFor(m) : null,
              onReply: onReply,
              onEdit: onEdit,
            ),
          _PendingRow(:final item) => _PendingBubble(key: ValueKey(item.uid), item: item),
        };
      },
    );
  }
}

/// Centered pill: day separators, the beginning marker and system messages.
class DayPill extends StatelessWidget {
  const DayPill({super.key, required this.text});
  final String text;

  @override
  Widget build(BuildContext context) {
    final c = AppColors.of(context);
    return Center(
      child: Container(
        margin: const EdgeInsets.symmetric(vertical: 10),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
        decoration: BoxDecoration(
          color: c.card.withValues(alpha: 0.85),
          borderRadius: BorderRadius.circular(999),
          border: Border.all(color: c.border),
        ),
        child: Text(text, textAlign: TextAlign.center, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w500, color: c.mutedForeground)),
      ),
    );
  }
}

/// Sender name colour, as on the web: oklch(0.52 0.15 h) light, oklch(0.78 0.12 h) dark.
Color senderColor(BuildContext context, String seed) {
  final dark = AppColors.of(context).dark;
  return dark ? oklch(0.78, 0.12, hueFor(seed).toDouble()) : oklch(0.52, 0.15, hueFor(seed).toDouble());
}

class MessageBubble extends ConsumerWidget {
  const MessageBubble({super.key, required this.m, required this.conv, required this.isMe, required this.grouped, this.tick, required this.onReply, required this.onEdit});
  final Message m;
  final Conversation conv;
  final bool isMe;
  final bool grouped;
  final String? tick;
  final void Function(Message) onReply;
  final void Function(Message) onEdit;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = ref.watch(tProvider);
    final sender = ref.watch(chatProvider.select((s) => s.members[m.senderId]));
    final replySender = ref.watch(chatProvider.select((s) => m.replyTo == null ? null : s.members[m.replyTo!.senderId]));
    final c = AppColors.of(context);
    final deleted = m.deleted;
    final like = m.type == 'like' && !deleted;
    final f = deleted ? null : m.file;
    final isImage = f != null && m.type == 'image';
    final isVideo = f != null && m.type == 'video';
    final isVoice = f != null && (m.type == 'voice' || m.type == 'audio');
    final hasText = !deleted && m.text != null && m.text!.isNotEmpty;
    final mediaOnly = (isImage || isVideo) && !hasText;
    final bg = deleted ? Colors.transparent : (isMe ? c.bubbleOut : c.bubbleIn);
    final fg = deleted ? c.mutedForeground : (isMe ? c.bubbleOutForeground : c.bubbleInForeground);
    final showSender = !isMe && !grouped && !conv.isDirect;
    final metaColor = like || mediaOnly ? c.mutedForeground : fg.withValues(alpha: 0.7);

    Widget content;
    if (deleted) {
      content = Row(mainAxisSize: MainAxisSize.min, children: [
        Icon(LucideIcons.ban, size: 14, color: fg),
        const SizedBox(width: 6),
        Flexible(child: Text(t('message.deleted'), style: TextStyle(color: fg, fontStyle: FontStyle.italic, fontSize: 14))),
      ]);
    } else if (like) {
      content = const Text('👍', style: TextStyle(fontSize: 44, height: 1.1));
    } else {
      content = Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
        if (f != null)
          switch (m.type) {
            'image' => ClipRRect(borderRadius: BorderRadius.circular(Radii.xl - 4), child: ImageContent(file: f)),
            'video' => ClipRRect(borderRadius: BorderRadius.circular(Radii.xl - 4), child: VideoContent(file: f, color: fg)),
            'voice' || 'audio' => VoicePlayer(id: m.id, fileId: f.fileId, tone: isMe ? VoiceTone.outgoing : VoiceTone.incoming),
            _ => FileContent(file: f, color: fg),
          },
        if (hasText)
          Padding(
            padding: EdgeInsets.fromLTRB(isImage || isVideo ? 8 : 0, isImage || isVideo ? 6 : 0, isImage || isVideo ? 8 : 0, 0),
            child: _LinkText(key: const Key('message-text'), text: m.text!, color: fg, linkColor: isMe ? fg : c.primary),
          ),
      ]);
    }

    final meta = Row(mainAxisSize: MainAxisSize.min, children: [
      if (m.editedAt != null && !deleted) Text('${t('message.edited')} · ', style: TextStyle(fontSize: 11, color: metaColor)),
      Text(DateFormat.Hm().format(m.createdAt), style: TextStyle(fontSize: 11, color: metaColor, fontFeatures: const [FontFeature.tabularFigures()])),
      if (tick != null && !deleted) ...[
        const SizedBox(width: 3),
        TickIcon(tick: tick!, color: metaColor, onBubble: isMe && !like && !mediaOnly),
      ],
    ]);

    final r = Radius.circular(Radii.xxl - 2);
    const small = Radius.circular(Radii.md - 2);
    final radius = BorderRadiusDirectional.only(
      topStart: !grouped && !isMe ? small : r,
      topEnd: !grouped && isMe ? small : r,
      bottomStart: r,
      bottomEnd: r,
    );

    final padding = like
        ? EdgeInsets.zero
        : mediaOnly || isImage || isVideo
            ? const EdgeInsets.all(4)
            : isVoice
                ? const EdgeInsets.fromLTRB(10, 8, 10, 6)
                : const EdgeInsets.fromLTRB(12, 7, 12, 6);

    final bubble = Container(
      key: Key('bubble-${m.id}'),
      constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * 0.8),
      padding: padding,
      decoration: like
          ? null
          : BoxDecoration(
              color: bg,
              borderRadius: radius,
              border: deleted ? Border.all(color: c.border) : (isMe ? null : Border.all(color: c.border.withValues(alpha: 0.7))),
              boxShadow: !isMe && !deleted ? const [BoxShadow(color: Color(0x0A000000), blurRadius: 2, offset: Offset(0, 1))] : null,
            ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
        if (showSender)
          Padding(
            padding: EdgeInsets.fromLTRB(isImage || isVideo ? 8 : 0, isImage || isVideo ? 4 : 0, 0, 2),
            child: Text(sender?.name ?? t('chat.unknownUser'),
                maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontWeight: FontWeight.w600, fontSize: 13, color: senderColor(context, m.senderId))),
          ),
        if (m.replyTo != null && !deleted)
          Container(
            key: const Key('reply-quote'),
            margin: EdgeInsets.fromLTRB(isImage || isVideo ? 4 : 0, isImage || isVideo ? 4 : 0, isImage || isVideo ? 4 : 0, 4),
            padding: const EdgeInsetsDirectional.fromSTEB(8, 4, 8, 4),
            constraints: const BoxConstraints(minWidth: 120),
            decoration: BoxDecoration(
              color: isMe ? Colors.black.withValues(alpha: 0.15) : c.primary.withValues(alpha: 0.08),
              borderRadius: BorderRadius.circular(Radii.md),
              border: BorderDirectional(start: BorderSide(color: isMe ? fg.withValues(alpha: 0.7) : c.primary, width: 3)),
            ),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
              Text(replySender?.name ?? '', maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontWeight: FontWeight.w600, fontSize: 13, color: isMe ? fg : c.primary)),
              Text(m.replyTo!.text ?? _replyPreview(m.replyTo!, t),
                  textDirection: m.replyTo!.text == null ? null : textDirOf(m.replyTo!.text!),
                  maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 13, color: fg.withValues(alpha: 0.8))),
            ]),
          ),
        if (mediaOnly)
          Stack(children: [
            content,
            PositionedDirectional(
              end: 6,
              bottom: 6,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                decoration: BoxDecoration(color: Colors.black.withValues(alpha: 0.45), borderRadius: BorderRadius.circular(999)),
                child: DefaultTextStyle.merge(
                  style: const TextStyle(color: Colors.white),
                  child: _MetaOnImage(m: m, tick: tick),
                ),
              ),
            ),
          ])
        else
          Wrap(
            alignment: WrapAlignment.end,
            crossAxisAlignment: WrapCrossAlignment.end,
            spacing: 8,
            children: [
              content,
              Padding(padding: EdgeInsets.only(top: like ? 0 : 3, right: isImage || isVideo ? 6 : 0, left: isImage || isVideo ? 6 : 0, bottom: isImage || isVideo ? 2 : 0), child: meta),
            ],
          ),
      ]),
    );

    final row = Padding(
      padding: EdgeInsets.only(top: grouped ? 2 : 8),
      child: Row(
        mainAxisAlignment: isMe ? MainAxisAlignment.end : MainAxisAlignment.start,
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          if (!isMe && !conv.isDirect)
            Padding(
              padding: const EdgeInsetsDirectional.only(end: 6),
              child: grouped ? const SizedBox(width: 30) : Avatar(name: sender?.name ?? '?', url: sender?.image, seed: m.senderId, size: 30),
            ),
          Flexible(
            child: GestureDetector(
              onLongPress: deleted ? null : () => _actions(context, ref, t),
              child: bubble,
            ),
          ),
        ],
      ),
    );
    if (deleted || conv.type == 'channel') return row;
    return _SwipeToReply(onReply: () => onReply(m), child: row);
  }

  void _actions(BuildContext context, WidgetRef ref, Tr t) {
    HapticFeedback.selectionClick();
    final canModerate = !conv.isDirect && conv.myRole == 'admin';
    showModalBottomSheet<void>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(8, 0, 8, 8),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            if (conv.type != 'channel')
              _SheetAction(icon: LucideIcons.reply, label: t('message.reply'), onTap: () {
                Navigator.pop(ctx);
                onReply(m);
              }),
            if (m.text != null)
              _SheetAction(icon: LucideIcons.copy, label: t('message.copy'), onTap: () {
                Navigator.pop(ctx);
                Clipboard.setData(ClipboardData(text: m.text!));
                showInfo(context, t('message.copied'));
              }),
            if (isMe && m.type == 'text')
              _SheetAction(icon: LucideIcons.pencil, label: t('message.edit'), onTap: () {
                Navigator.pop(ctx);
                onEdit(m);
              }),
            if (isMe || canModerate)
              _SheetAction(
                icon: LucideIcons.trash2,
                label: t('message.delete'),
                danger: true,
                onTap: () async {
                  Navigator.pop(ctx);
                  if (await confirm(context, title: t('message.deleteTitle'), body: t('message.deleteBody'), action: t('message.delete'), t: t, danger: true)) {
                    try {
                      await ref.read(chatProvider.notifier).deleteMessage(m.id);
                    } catch (e) {
                      if (context.mounted) showError(context, e, t);
                    }
                  }
                },
              ),
          ]),
        ),
      ),
    );
  }
}

String _replyPreview(ReplyRef r, Tr t) => _typePreview(r.type, t);

/// Short label for a message without text: reply quotes and pending (unsent) bubbles.
String _typePreview(String type, Tr t) => switch (type) {
      'image' => '🖼 ${t('message.photo')}',
      'voice' || 'audio' => '🎤 ${t('message.voice')}',
      'video' => '🎬 ${t('message.video')}',
      'like' => '👍',
      _ => '📎 ${t('message.file')}',
    };

class _MetaOnImage extends StatelessWidget {
  const _MetaOnImage({required this.m, required this.tick});
  final Message m;
  final String? tick;

  @override
  Widget build(BuildContext context) => Row(mainAxisSize: MainAxisSize.min, children: [
        Text(DateFormat.Hm().format(m.createdAt), style: const TextStyle(fontSize: 11, color: Colors.white)),
        if (tick != null) ...[const SizedBox(width: 3), TickIcon(tick: tick!, color: Colors.white, onBubble: true)],
      ]);
}

/// Message status ticks: sending (clock), sent (check), delivered/read (double check; read is sky blue).
class TickIcon extends ConsumerWidget {
  const TickIcon({super.key, required this.tick, required this.color, this.onBubble = false});
  final String tick;
  final Color color;
  final bool onBubble;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = ref.watch(tProvider);
    final dark = AppColors.of(context).dark;
    final read = tick == 'read';
    final readColor = onBubble || dark ? const Color(0xFF7DD3FC) : const Color(0xFF38BDF8);
    final icon = switch (tick) {
      'pending' => LucideIcons.clock,
      'sent' => LucideIcons.check,
      _ => LucideIcons.checkCheck,
    };
    return Semantics(
      label: t('message.${tick == 'pending' ? 'sending' : tick}'),
      child: Icon(icon, key: Key('tick-$tick'), size: tick == 'pending' ? 12 : 15, color: read ? readColor : color),
    );
  }
}

class _SheetAction extends StatelessWidget {
  const _SheetAction({required this.icon, required this.label, required this.onTap, this.danger = false});
  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final bool danger;

  @override
  Widget build(BuildContext context) {
    final c = AppColors.of(context);
    final color = danger ? c.destructive : c.foreground;
    return ListTile(
      leading: Icon(icon, size: 20, color: danger ? c.destructive : c.mutedForeground),
      title: Text(label, style: TextStyle(color: color, fontWeight: FontWeight.w500)),
      onTap: onTap,
      dense: true,
      visualDensity: const VisualDensity(vertical: 0.5),
    );
  }
}

/// Drag a message toward the end edge to reply, with a reply icon that fills in.
class _SwipeToReply extends StatefulWidget {
  const _SwipeToReply({required this.child, required this.onReply});
  final Widget child;
  final VoidCallback onReply;
  @override
  State<_SwipeToReply> createState() => _SwipeToReplyState();
}

class _SwipeToReplyState extends State<_SwipeToReply> with SingleTickerProviderStateMixin {
  static const _trigger = 64.0;
  double _dx = 0;
  bool _armed = false;
  late final AnimationController _back = AnimationController(vsync: this, duration: const Duration(milliseconds: 180))
    ..addListener(() => setState(() => _dx = _from * (1 - _back.value)));
  double _from = 0;

  @override
  void dispose() {
    _back.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final rtl = Directionality.of(context) == TextDirection.rtl;
    final c = AppColors.of(context);
    final progress = (_dx / _trigger).clamp(0.0, 1.0);
    return GestureDetector(
      behavior: HitTestBehavior.translucent,
      onHorizontalDragUpdate: (d) {
        // Toward the end edge only (right in LTR, left in RTL).
        final delta = rtl ? -d.delta.dx : d.delta.dx;
        setState(() => _dx = (_dx + delta).clamp(0.0, _trigger * 1.4));
        final armed = _dx >= _trigger;
        if (armed && !_armed) HapticFeedback.selectionClick();
        _armed = armed;
      },
      onHorizontalDragEnd: (_) {
        if (_armed) widget.onReply();
        _armed = false;
        _from = _dx;
        _back.forward(from: 0);
      },
      onHorizontalDragCancel: () {
        _armed = false;
        _from = _dx;
        _back.forward(from: 0);
      },
      child: Stack(alignment: AlignmentDirectional.centerStart, children: [
        if (_dx > 4)
          PositionedDirectional(
            start: 4,
            child: Opacity(
              opacity: progress,
              child: Transform.scale(
                scale: 0.6 + 0.4 * progress,
                child: Container(
                  width: 32,
                  height: 32,
                  decoration: BoxDecoration(color: progress >= 1 ? c.primary : c.muted, shape: BoxShape.circle),
                  child: Icon(LucideIcons.reply, size: 16, color: progress >= 1 ? c.primaryForeground : c.mutedForeground),
                ),
              ),
            ),
          ),
        Transform.translate(offset: Offset(rtl ? -_dx : _dx, 0), child: widget.child),
      ]),
    );
  }
}

/// "Join" banner for an SFU call running in a group.
class JoinCallBanner extends ConsumerWidget {
  const JoinCallBanner({super.key, required this.call, required this.recordCalls, required this.enabled});
  final ActiveCall call;
  final bool recordCalls;
  final bool enabled;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = ref.watch(tProvider);
    final c = AppColors.of(context);
    final details = [
      t('call.participants', {'count': call.participantIds.length}),
      if (call.recorded || recordCalls) t('call.recordedHint'),
    ].join(' · ');
    return Container(
      margin: const EdgeInsets.fromLTRB(10, 8, 10, 0),
      padding: const EdgeInsetsDirectional.fromSTEB(12, 8, 8, 8),
      decoration: BoxDecoration(
        color: c.accent,
        borderRadius: BorderRadius.circular(Radii.xl),
        border: Border.all(color: c.primary.withValues(alpha: 0.25)),
      ),
      child: Row(children: [
        Container(
          width: 34,
          height: 34,
          decoration: BoxDecoration(color: c.primary, shape: BoxShape.circle),
          child: Icon(call.video ? LucideIcons.video : LucideIcons.phone, size: 17, color: c.primaryForeground),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
            Text(t('call.inProgress'), style: TextStyle(fontWeight: FontWeight.w600, color: c.accentForeground)),
            Text(details, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12, color: c.accentForeground.withValues(alpha: 0.8))),
          ]),
        ),
        FilledButton(
          key: const Key('join-call'),
          style: FilledButton.styleFrom(minimumSize: const Size(64, 36), shape: const StadiumBorder()),
          onPressed: enabled ? () => ref.read(callProvider.notifier).join(call.callId, conversationId: call.conversationId) : null,
          child: Text(t('call.join')),
        ),
      ]),
    );
  }
}

/// A `call` message: the conversation's call log (missed / ended with duration / recorded).
class CallLogBubble extends ConsumerWidget {
  const CallLogBubble({super.key, required this.m, required this.isMe});
  final Message m;
  final bool isMe;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = ref.watch(tProvider);
    final c = AppColors.of(context);
    final call = m.call;
    final missed = call?.missed ?? false;
    final color = missed ? c.destructive : c.mutedForeground;
    return Padding(
      key: ValueKey('call-log-${m.id}'),
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Center(
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
          decoration: BoxDecoration(
            color: c.card,
            borderRadius: BorderRadius.circular(999),
            border: Border.all(color: missed ? c.destructive.withValues(alpha: 0.4) : c.border),
          ),
          child: Row(mainAxisSize: MainAxisSize.min, children: [
            Icon(missed ? LucideIcons.phoneMissed : (call?.video == true ? LucideIcons.video : LucideIcons.phone), size: 15, color: color),
            const SizedBox(width: 6),
            Flexible(child: Text(call != null ? callLabel(call, isMe, t) : t('call.title'), style: TextStyle(fontSize: 13, color: color, fontWeight: FontWeight.w500))),
            if (call?.recorded == true) ...[
              const SizedBox(width: 6),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 1),
                decoration: BoxDecoration(color: c.warningSoft, borderRadius: BorderRadius.circular(999)),
                child: Text(t('call.log.recorded'), style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: c.warningText)),
              ),
            ],
            const SizedBox(width: 6),
            Text(DateFormat.Hm().format(m.createdAt), style: TextStyle(fontSize: 11, color: c.mutedForeground)),
          ]),
        ),
      ),
    );
  }
}

/// Text with tappable http(s) links (never rendered as HTML).
class _LinkText extends StatelessWidget {
  const _LinkText({super.key, required this.text, required this.color, required this.linkColor});
  final String text;
  final Color color;
  final Color linkColor;

  @override
  Widget build(BuildContext context) {
    final spans = <InlineSpan>[];
    final re = RegExp(r'https?://[^\s<>"]+');
    var last = 0;
    for (final m in re.allMatches(text)) {
      if (m.start > last) spans.add(TextSpan(text: text.substring(last, m.start)));
      final url = m.group(0)!.replaceFirst(RegExp(r'[.,;:!?)]+$'), '');
      spans.add(TextSpan(
        text: url,
        style: TextStyle(decoration: TextDecoration.underline, color: linkColor, decorationColor: linkColor),
        recognizer: TapGestureRecognizer()..onTap = () => launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication),
      ));
      last = m.start + url.length;
    }
    if (last < text.length) spans.add(TextSpan(text: text.substring(last)));
    // Emoji-only messages read larger, as on the web.
    final emojiOnly = _emojiOnly(text);
    return Text.rich(
      TextSpan(style: TextStyle(color: color, fontSize: emojiOnly ? 32 : 15, height: emojiOnly ? 1.2 : 1.35), children: spans),
      textDirection: textDirOf(text),
    );
  }
}

/// One to three emoji and nothing else (joiners and variation selectors allowed).
bool _emojiOnly(String text) {
  final runes = text.trim().runes.toList();
  if (runes.isEmpty) return false;
  var count = 0;
  for (final r in runes) {
    if (r == 0x200d || (r >= 0xfe00 && r <= 0xfe0f) || (r >= 0x1f3fb && r <= 0x1f3ff)) continue;
    final emoji = (r >= 0x1f000 && r <= 0x1faff) || (r >= 0x2600 && r <= 0x27bf) || (r >= 0x2b00 && r <= 0x2bff) || r == 0x2764;
    if (!emoji) return false;
    count++;
  }
  return count <= 3;
}

class _PendingBubble extends ConsumerWidget {
  const _PendingBubble({super.key, required this.item});
  final OutboxItem item;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = ref.watch(tProvider);
    final c = AppColors.of(context);
    const r = Radius.circular(Radii.xxl - 2);
    return Padding(
      padding: const EdgeInsets.only(top: 8),
      child: Row(mainAxisAlignment: MainAxisAlignment.end, children: [
        Flexible(
          child: Container(
            constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * 0.8),
            padding: const EdgeInsets.fromLTRB(12, 7, 12, 6),
            decoration: BoxDecoration(
              color: c.bubbleOut.withValues(alpha: item.failed ? 0.55 : 0.75),
              borderRadius: const BorderRadius.all(r),
              border: item.failed ? Border.all(color: c.destructive, width: 1.5) : null,
            ),
            child: Column(crossAxisAlignment: CrossAxisAlignment.end, mainAxisSize: MainAxisSize.min, children: [
              Text(item.text ?? _typePreview(item.type, t), style: TextStyle(color: c.bubbleOutForeground, fontSize: 15)),
              const SizedBox(height: 2),
              if (item.failed)
                Wrap(crossAxisAlignment: WrapCrossAlignment.center, spacing: 4, children: [
                  Icon(LucideIcons.circleAlert, size: 14, color: c.bubbleOutForeground),
                  Text(t('message.failed'), style: TextStyle(color: c.bubbleOutForeground, fontSize: 12)),
                  _PillButton(label: t('message.retry'), onTap: () => ref.read(chatProvider.notifier).retry(item)),
                  _PillButton(label: t('common.discard'), onTap: () => ref.read(chatProvider.notifier).discard(item)),
                ])
              else
                TickIcon(tick: 'pending', color: c.bubbleOutForeground.withValues(alpha: 0.8), onBubble: true),
            ]),
          ),
        ),
      ]),
    );
  }
}

class _PillButton extends StatelessWidget {
  const _PillButton({required this.label, required this.onTap});
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Material(
        color: Colors.white.withValues(alpha: 0.2),
        shape: const StadiumBorder(),
        child: InkWell(
          customBorder: const StadiumBorder(),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
            child: Text(label, style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w600)),
          ),
        ),
      );
}

// ---------------------------------------------------------------------------
// Composer
// ---------------------------------------------------------------------------

/// The web's emoji set (Composer.tsx `EMOJIS`).
const _emojis =
    '😀 😁 😂 🤣 😊 😍 😘 😎 🤩 🙂 😉 😇 🤗 🤔 😐 😴 😢 😭 😡 😱 🥳 🤝 👍 👎 👏 🙏 💪 👌 ✌️ 🤞 👋 🙌 ❤️ 🧡 💛 💚 💙 💜 🖤 💔 🔥 ⭐ ✨ 🎉 🎁 ☕ 🌹 🌸 🌙 ☀️ ⚡ ✅ ❌ ❓ ❗ 💯 📌 📎 📷 🎤 🎵 📅 ⏰ 🚗 ✈️ 🏠';

class _Upload {
  _Upload(this.name) : cancel = CancelToken();
  final String name;
  final CancelToken cancel;
  double progress = 0;
}

class _Composer extends ConsumerStatefulWidget {
  const _Composer({required this.conv, required this.replyTo, required this.editing, required this.onCancelContext, required this.onSent});
  final Conversation conv;
  final Message? replyTo;
  final Message? editing;
  final VoidCallback onCancelContext;
  final VoidCallback onSent;
  @override
  ConsumerState<_Composer> createState() => _ComposerState();
}

class _ComposerState extends ConsumerState<_Composer> {
  final _text = TextEditingController();
  final _focus = FocusNode();
  final List<_Upload> _uploads = [];
  String? _editingId;
  bool _emoji = false;

  ChatController get _chat => ref.read(chatProvider.notifier);

  @override
  void initState() {
    super.initState();
    _focus.addListener(() {
      if (_focus.hasFocus && _emoji) setState(() => _emoji = false);
    });
  }

  @override
  void didUpdateWidget(covariant _Composer old) {
    super.didUpdateWidget(old);
    if (widget.editing?.id != _editingId) {
      _editingId = widget.editing?.id;
      if (widget.editing != null) {
        _text.text = widget.editing!.text ?? '';
        _focus.requestFocus();
      }
    }
    if (widget.replyTo != null && widget.replyTo?.id != old.replyTo?.id) _focus.requestFocus();
  }

  @override
  void dispose() {
    _chat.typing(widget.conv.id, false);
    _focus.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final t = ref.read(tProvider);
    final value = _text.text.trim();
    if (value.isEmpty) return;
    if (widget.editing != null) {
      try {
        await _chat.editMessage(widget.editing!.id, value);
        _text.clear();
        widget.onCancelContext();
      } catch (e) {
        if (mounted) showError(context, e, t);
      }
      return;
    }
    _text.clear();
    setState(() {});
    _chat.typing(widget.conv.id, false);
    await _chat.send(widget.conv.id, type: 'text', text: value, replyToId: widget.replyTo?.id);
    widget.onCancelContext();
    widget.onSent();
  }

  Future<void> _uploadAndSend(String path, String name, {String? forceType, bool deleteAfter = false}) async {
    final t = ref.read(tProvider);
    final maxMB = ref.read(sessionProvider).me!.active!.settings.maxUploadMB;
    final size = await File(path).length();
    if (size > maxMB * 1024 * 1024) {
      if (mounted) showInfo(context, t('errors.FILE_TOO_LARGE_MB', {'mb': maxMB}));
      return;
    }
    final up = _Upload(name);
    setState(() => _uploads.add(up));
    try {
      final api = ref.read(sessionProvider).api!;
      final res = await api.upload(path, name, onProgress: (p) => setState(() => up.progress = p), cancel: up.cancel);
      final mime = res['mime']?.toString() ?? lookupMimeType(name) ?? '';
      final type = forceType ??
          (mime.startsWith('image/') ? 'image' : mime.startsWith('video/') ? 'video' : mime.startsWith('audio/') ? 'audio' : 'file');
      await _chat.send(widget.conv.id, type: type, fileId: res['fileId'].toString(), replyToId: widget.replyTo?.id);
      widget.onCancelContext();
      widget.onSent();
    } catch (e) {
      if (!up.cancel.isCancelled && mounted) showError(context, e, t);
    } finally {
      if (mounted) setState(() => _uploads.remove(up));
      if (deleteAfter) unawaited(File(path).delete().then((_) {}, onError: (_) {}));
    }
  }

  Future<void> _sendVoice(VoiceClip clip) =>
      _uploadAndSend(clip.path, clip.path.split(Platform.pathSeparator).last, forceType: 'voice', deleteAfter: true);

  Future<void> _attach() async {
    final t = ref.read(tProvider);
    final choice = await showModalBottomSheet<String>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(8, 0, 8, 8),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            _SheetAction(icon: LucideIcons.camera, label: t('mobile.camera'), onTap: () => Navigator.pop(ctx, 'camera')),
            _SheetAction(icon: LucideIcons.image, label: t('mobile.gallery'), onTap: () => Navigator.pop(ctx, 'gallery')),
            _SheetAction(icon: LucideIcons.fileText, label: t('mobile.document'), onTap: () => Navigator.pop(ctx, 'file')),
          ]),
        ),
      ),
    );
    if (choice == null) return;
    final picker = ImagePicker();
    if (choice == 'camera') {
      final x = await picker.pickImage(source: ImageSource.camera, imageQuality: 85);
      if (x != null) await _uploadAndSend(x.path, x.name);
    } else if (choice == 'gallery') {
      final list = await picker.pickMultipleMedia(imageQuality: 85, limit: 10);
      for (final x in list) {
        unawaited(_uploadAndSend(x.path, x.name));
      }
    } else {
      final files = await FilePicker.pickFiles();
      for (final f in files) {
        if (f.path != null) unawaited(_uploadAndSend(f.path!, f.name));
      }
    }
  }

  void _toggleEmoji() {
    if (_emoji) {
      setState(() => _emoji = false);
      _focus.requestFocus();
    } else {
      _focus.unfocus();
      SystemChannels.textInput.invokeMethod<void>('TextInput.hide');
      setState(() => _emoji = true);
    }
  }

  void _insert(String e) {
    final v = _text.value;
    final sel = v.selection.isValid ? v.selection : TextSelection.collapsed(offset: v.text.length);
    final next = v.text.replaceRange(sel.start, sel.end, e);
    _text.value = TextEditingValue(text: next, selection: TextSelection.collapsed(offset: sel.start + e.length));
    if (widget.editing == null) _chat.typing(widget.conv.id, true);
    setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final t = ref.watch(tProvider);
    final c = AppColors.of(context);
    final members = ref.watch(chatProvider.select((s) => s.members));
    if (widget.conv.type == 'channel' && widget.conv.myRole != 'admin') {
      return Container(
        color: c.chat,
        child: SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
              Icon(LucideIcons.megaphone, size: 16, color: c.mutedForeground),
              const SizedBox(width: 8),
              Flexible(child: Text(t('chat.channelReadOnly'), textAlign: TextAlign.center, style: TextStyle(color: c.mutedForeground))),
            ]),
          ),
        ),
      );
    }
    final contextMsg = widget.editing ?? widget.replyTo;
    final hasText = _text.text.trim().isNotEmpty;
    final rtl = Directionality.of(context) == TextDirection.rtl;
    return Container(
      color: c.chat,
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(8, 4, 8, 8),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            for (final u in _uploads)
              Container(
                key: const Key('upload-item'),
                margin: const EdgeInsets.only(bottom: 6),
                padding: const EdgeInsets.fromLTRB(12, 4, 4, 4),
                decoration: BoxDecoration(color: c.card, borderRadius: BorderRadius.circular(Radii.lg), border: Border.all(color: c.border)),
                child: Row(children: [
                  Icon(LucideIcons.paperclip, size: 16, color: c.mutedForeground),
                  const SizedBox(width: 8),
                  Expanded(child: Text(u.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 13.5))),
                  const SizedBox(width: 8),
                  SizedBox(width: 80, child: LinearProgressIndicator(value: u.progress)),
                  IconButton(icon: const Icon(LucideIcons.x, size: 16), tooltip: t('common.cancel'), onPressed: () => u.cancel.cancel()),
                ]),
              ),
            Container(
              key: const Key('composer-card'),
              clipBehavior: Clip.antiAlias,
              decoration: BoxDecoration(
                color: c.card,
                borderRadius: BorderRadius.circular(26),
                border: Border.all(color: c.border),
                boxShadow: c.dark ? null : const [BoxShadow(color: Color(0x0F000000), blurRadius: 6, offset: Offset(0, 2))],
              ),
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                if (contextMsg != null)
                  Container(
                    key: const Key('composer-context'),
                    padding: const EdgeInsetsDirectional.fromSTEB(16, 6, 4, 6),
                    decoration: BoxDecoration(color: c.muted.withValues(alpha: 0.6), border: Border(bottom: BorderSide(color: c.border))),
                    child: Row(children: [
                      Icon(widget.editing != null ? LucideIcons.pencil : LucideIcons.reply, size: 16, color: c.primary),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Container(
                          padding: const EdgeInsetsDirectional.only(start: 10),
                          decoration: BoxDecoration(border: BorderDirectional(start: BorderSide(color: c.primary, width: 2))),
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Text(
                              widget.editing != null ? t('message.editing') : t('message.replyingTo', {'name': members[contextMsg.senderId]?.name ?? ''}),
                              style: TextStyle(fontWeight: FontWeight.w600, fontSize: 12, color: c.primary),
                            ),
                            Text(messagePreview(contextMsg, t), maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 13.5, color: c.mutedForeground)),
                          ]),
                        ),
                      ),
                      IconButton(
                        icon: const Icon(LucideIcons.x, size: 18),
                        tooltip: t('common.cancel'),
                        onPressed: () {
                          if (widget.editing != null) _text.clear();
                          widget.onCancelContext();
                        },
                      ),
                    ]),
                  ),
                VoiceComposer(
                  disabled: widget.editing != null,
                  onSend: _sendVoice,
                  builder: (mic) => Padding(
                    padding: const EdgeInsets.all(4),
                    child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
                      IconButton(
                        key: const Key('emoji-toggle'),
                        tooltip: t('chat.emoji'),
                        onPressed: _toggleEmoji,
                        icon: Icon(_emoji ? LucideIcons.keyboard : LucideIcons.smile, size: 22),
                      ),
                      Expanded(
                        child: TextField(
                          key: const Key('composer'),
                          controller: _text,
                          focusNode: _focus,
                          minLines: 1,
                          maxLines: 6,
                          maxLength: 10000,
                          textCapitalization: TextCapitalization.sentences,
                          style: const TextStyle(fontSize: 15.5),
                          decoration: InputDecoration(
                            hintText: t('chat.typeMessage'),
                            counterText: '',
                            filled: false,
                            border: InputBorder.none,
                            enabledBorder: InputBorder.none,
                            focusedBorder: InputBorder.none,
                            contentPadding: const EdgeInsets.symmetric(horizontal: 4, vertical: 12),
                          ),
                          onChanged: (_) {
                            if (widget.editing == null) _chat.typing(widget.conv.id, true);
                            setState(() {});
                          },
                        ),
                      ),
                      if (widget.editing == null && !hasText)
                        IconButton(
                          key: const Key('attach'),
                          icon: Transform.rotate(angle: rtl ? 0.8 : -0.8, child: const Icon(LucideIcons.paperclip, size: 21)),
                          onPressed: _attach,
                          tooltip: t('chat.attach'),
                        ),
                      if (hasText || widget.editing != null)
                        Padding(
                          padding: const EdgeInsets.all(2),
                          child: IconButton(
                            key: const Key('send'),
                            style: filledIconStyle(context, size: 42),
                            tooltip: t('chat.send'),
                            onPressed: hasText ? _submit : null,
                            icon: widget.editing != null
                                ? const Icon(LucideIcons.check, size: 20)
                                : Transform.flip(flipX: rtl, child: const Icon(LucideIcons.sendHorizontal, size: 20)),
                          ),
                        )
                      else ...[
                        IconButton(
                          key: const Key('like'),
                          icon: const Icon(LucideIcons.thumbsUp, size: 21),
                          onPressed: () => _chat.send(widget.conv.id, type: 'like'),
                          tooltip: t('chat.like'),
                        ),
                        mic,
                      ],
                    ]),
                  ),
                ),
              ]),
            ),
            AnimatedSize(
              duration: const Duration(milliseconds: 200),
              curve: Curves.easeOutCubic,
              child: _emoji
                  ? Container(
                      key: const Key('emoji-panel'),
                      height: 232,
                      margin: const EdgeInsets.only(top: 8),
                      decoration: BoxDecoration(color: c.card, borderRadius: BorderRadius.circular(Radii.xl), border: Border.all(color: c.border)),
                      child: GridView.count(
                        crossAxisCount: 8,
                        padding: const EdgeInsets.all(8),
                        children: [
                          for (final e in _emojis.split(' '))
                            InkWell(
                              borderRadius: BorderRadius.circular(Radii.md),
                              onTap: () => _insert(e),
                              child: Center(child: Text(e, style: const TextStyle(fontSize: 24))),
                            ),
                        ],
                      ),
                    )
                  : const SizedBox(width: double.infinity),
            ),
          ]),
        ),
      ),
    );
  }
}
