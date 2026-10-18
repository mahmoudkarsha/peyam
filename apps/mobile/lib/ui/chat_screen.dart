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
import 'package:intl/intl.dart';
import 'package:mime/mime.dart';
import 'package:path_provider/path_provider.dart';
import 'package:record/record.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/models.dart';
import '../state/calls.dart';
import '../state/chat.dart';
import '../state/session.dart';
import 'common.dart';
import 'theme.dart';
import 'media.dart';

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
  late final ChatController _chat = ref.read(chatProvider.notifier);

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _chat.setActive(widget.conversationId));
    _scroll.addListener(() {
      if (_scroll.position.pixels > _scroll.position.maxScrollExtent - 300) _chat.loadOlder(widget.conversationId);
    });
  }

  @override
  void dispose() {
    _chat.setActive(null);
    _scroll.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final t = ref.watch(tProvider);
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
    Color? statusColor;
    if (typing.isNotEmpty) {
      status = conv.isDirect ? t('chat.typing') : t('chat.userTyping', {'name': members[typing.first]?.name ?? ''});
      statusColor = Theme.of(context).colorScheme.primary;
    } else if (conv.isDirect) {
      status = lastSeenLabel(presence, t);
      if (presence?.online == true) statusColor = Theme.of(context).colorScheme.primary;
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
      appBar: AppBar(
        titleSpacing: 0,
        title: InkWell(
          onTap: () => context.push('/chat/${conv.id}/info'),
          child: Row(children: [
            Avatar(name: title, url: conversationAvatar(conv, me, members), seed: conv.id, online: presence?.online ?? false, size: 38, icon: conversationIcon(conv)),
            const SizedBox(width: 10),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(title, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 16)),
                Text(status, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12, color: statusColor ?? Theme.of(context).hintColor)),
              ]),
            ),
          ]),
        ),
        actions: [
          if (callsShown) ...[
            IconButton(
              key: const Key('call-voice'),
              tooltip: t(group ? 'call.groupVoice' : 'call.voice') + recordedHint,
              onPressed: canCall ? () => call(false) : null,
              icon: const Icon(Icons.call_outlined),
            ),
            if (settings.allowVideo)
              IconButton(
                key: const Key('call-video'),
                tooltip: t(group ? 'call.groupVideo' : 'call.video') + recordedHint,
                onPressed: canCall ? () => call(true) : null,
                icon: const Icon(Icons.videocam_outlined),
              ),
          ],
        ],
      ),
      body: Column(children: [
        if (showJoinBanner) JoinCallBanner(call: activeCall, recordCalls: settings.recordCalls, enabled: callIdle),
        Expanded(child: _MessageList(conv: conv, scroll: _scroll, onReply: (m) => setState(() {
          _editing = null;
          _replyTo = m;
        }), onEdit: (m) => setState(() {
          _replyTo = null;
          _editing = m;
        }))),
        _Composer(
          conv: conv,
          replyTo: _replyTo,
          editing: _editing,
          onCancelContext: () => setState(() {
            _replyTo = null;
            _editing = null;
          }),
          onSent: () {
            if (_scroll.hasClients) _scroll.animateTo(0, duration: const Duration(milliseconds: 200), curve: Curves.easeOut);
          },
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
    return ListView.builder(
      controller: scroll,
      reverse: true,
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
      itemCount: reversed.length + (state?.loading == true ? 1 : 0),
      itemBuilder: (_, i) {
        if (i >= reversed.length) return const Padding(padding: EdgeInsets.all(12), child: Center(child: CircularProgressIndicator(strokeWidth: 2)));
        final row = reversed[i];
        return switch (row) {
          _DayRow(:final day) => Center(
              child: Container(
                margin: const EdgeInsets.symmetric(vertical: 10),
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 2),
                decoration: BoxDecoration(
                  color: Theme.of(context).colorScheme.surface,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: Theme.of(context).colorScheme.outlineVariant),
                ),
                child: Text(dayLabel(day, locale, t),
                    style: Theme.of(context).textTheme.labelSmall?.copyWith(color: Theme.of(context).colorScheme.onSurfaceVariant)),
              ),
            ),
          _MsgRow(:final m) when m.type == 'call' => CallLogBubble(m: m, isMe: m.senderId == me),
          _MsgRow(:final m, :final grouped) => MessageBubble(
              m: m,
              conv: conv,
              isMe: m.senderId == me,
              grouped: grouped,
              tick: m.senderId == me ? tickFor(m) : null,
              onReply: onReply,
              onEdit: onEdit,
            ),
          _PendingRow(:final item) => _PendingBubble(item: item),
        };
      },
    );
  }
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
    final scheme = Theme.of(context).colorScheme;
    final colors = AppColors.of(context);
    final bg = isMe ? scheme.primary : colors.bubbleOther;
    final fg = isMe ? scheme.onPrimary : scheme.onSurface;
    final like = m.type == 'like' && !m.deleted;
    final showSender = !isMe && !grouped && !conv.isDirect;

    Widget content;
    if (m.deleted) {
      content = Text(t('message.deleted'), style: TextStyle(color: fg.withValues(alpha: 0.7), fontStyle: FontStyle.italic));
    } else if (like) {
      content = const Text('👍', style: TextStyle(fontSize: 40));
    } else {
      final f = m.file;
      content = Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
        if (f != null)
          switch (m.type) {
            'image' => ImageContent(file: f),
            'video' => VideoContent(file: f, color: fg),
            'voice' || 'audio' => AudioContent(file: f, color: fg),
            _ => FileContent(file: f, color: fg),
          },
        if (m.text != null && m.text!.isNotEmpty) _LinkText(text: m.text!, color: fg),
      ]);
    }

    final bubble = Container(
      constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * 0.78),
      padding: like ? EdgeInsets.zero : const EdgeInsets.fromLTRB(12, 8, 12, 6),
      decoration: like
          ? null
          : BoxDecoration(
              color: bg,
              borderRadius: BorderRadius.circular(12),
              border: isMe ? null : Border.all(color: colors.bubbleOtherBorder),
            ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
        if (showSender) Text(sender?.name ?? t('chat.unknownUser'), style: TextStyle(fontWeight: FontWeight.w600, fontSize: 13, color: colorFor(m.senderId))),
        if (m.replyTo != null && !m.deleted)
          Container(
            margin: const EdgeInsets.only(bottom: 4),
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
            decoration: BoxDecoration(
              color: fg.withValues(alpha: 0.08),
              borderRadius: BorderRadius.circular(6),
              border: BorderDirectional(start: BorderSide(color: fg, width: 3)),
            ),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(replySender?.name ?? '', style: TextStyle(fontWeight: FontWeight.w600, fontSize: 12, color: fg)),
              Text(m.replyTo!.text ?? '📎', maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 13, color: fg.withValues(alpha: 0.85))),
            ]),
          ),
        content,
        Row(mainAxisSize: MainAxisSize.min, children: [
          if (m.editedAt != null && !m.deleted) Text('${t('message.edited')} ', style: TextStyle(fontSize: 10.5, color: (like ? scheme.onSurface : fg).withValues(alpha: 0.7))),
          Text(DateFormat.Hm().format(m.createdAt), style: TextStyle(fontSize: 10.5, color: (like ? scheme.onSurface : fg).withValues(alpha: 0.7))),
          if (tick != null && !m.deleted) ...[
            const SizedBox(width: 3),
            Icon(
              tick == 'sent' ? Icons.check : Icons.done_all,
              size: 14,
              color: tick == 'read' ? (isMe ? colors.readTickOnMe : scheme.primary) : (like ? scheme.onSurface : fg).withValues(alpha: 0.7),
            ),
          ],
        ]),
      ]),
    );

    return Padding(
      padding: EdgeInsets.only(top: grouped ? 2 : 6),
      child: Row(
        mainAxisAlignment: isMe ? MainAxisAlignment.end : MainAxisAlignment.start,
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          if (!isMe && !conv.isDirect)
            Padding(
              padding: const EdgeInsetsDirectional.only(end: 6),
              child: grouped ? const SizedBox(width: 30) : Avatar(name: sender?.name ?? '?', url: sender?.image, seed: m.senderId, size: 30),
            ),
          GestureDetector(onLongPress: m.deleted ? null : () => _actions(context, ref, t), child: bubble),
        ],
      ),
    );
  }

  void _actions(BuildContext context, WidgetRef ref, Tr t) {
    final canModerate = !conv.isDirect && conv.myRole == 'admin';
    showModalBottomSheet<void>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          if (conv.type != 'channel')
            ListTile(leading: const Icon(Icons.reply), title: Text(t('message.reply')), onTap: () {
              Navigator.pop(ctx);
              onReply(m);
            }),
          if (m.text != null)
            ListTile(leading: const Icon(Icons.copy), title: Text(t('message.copy')), onTap: () {
              Navigator.pop(ctx);
              Clipboard.setData(ClipboardData(text: m.text!));
              showInfo(context, t('message.copied'));
            }),
          if (isMe && m.type == 'text')
            ListTile(leading: const Icon(Icons.edit_outlined), title: Text(t('message.edit')), onTap: () {
              Navigator.pop(ctx);
              onEdit(m);
            }),
          if (isMe || canModerate)
            ListTile(
              leading: Icon(Icons.delete_outline, color: Theme.of(ctx).colorScheme.error),
              title: Text(t('message.delete'), style: TextStyle(color: Theme.of(ctx).colorScheme.error)),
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
    final scheme = Theme.of(context).colorScheme;
    final details = [
      t('call.participants', {'count': call.participantIds.length}),
      if (call.recorded || recordCalls) t('call.recordedHint'),
    ].join(' · ');
    return Material(
      color: scheme.primaryContainer,
      child: Padding(
        padding: const EdgeInsetsDirectional.fromSTEB(14, 8, 10, 8),
        child: Row(children: [
          Icon(call.video ? Icons.videocam_outlined : Icons.call_outlined, color: scheme.onPrimaryContainer),
          const SizedBox(width: 10),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
              Text(t('call.inProgress'), style: TextStyle(fontWeight: FontWeight.w600, color: scheme.onPrimaryContainer)),
              Text(details, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12, color: scheme.onPrimaryContainer)),
            ]),
          ),
          FilledButton(
            key: const Key('join-call'),
            onPressed: enabled ? () => ref.read(callProvider.notifier).join(call.callId, conversationId: call.conversationId) : null,
            child: Text(t('call.join')),
          ),
        ]),
      ),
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
    final scheme = Theme.of(context).colorScheme;
    final call = m.call;
    final missed = call?.missed ?? false;
    final color = missed ? scheme.error : scheme.onSurfaceVariant;
    return Padding(
      key: ValueKey('call-log-${m.id}'),
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Center(
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
          decoration: BoxDecoration(
            color: scheme.surface,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: missed ? scheme.error.withValues(alpha: 0.5) : scheme.outlineVariant),
          ),
          child: Row(mainAxisSize: MainAxisSize.min, children: [
            Icon(missed ? Icons.phone_missed_outlined : (call?.video == true ? Icons.videocam_outlined : Icons.call_outlined), size: 16, color: color),
            const SizedBox(width: 6),
            Flexible(child: Text(call != null ? callLabel(call, isMe, t) : t('call.title'), style: TextStyle(fontSize: 13, color: color))),
            if (call?.recorded == true) ...[
              const SizedBox(width: 6),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
                decoration: BoxDecoration(color: Ledger.warning600.withValues(alpha: 0.15), borderRadius: BorderRadius.circular(8)),
                child: Text(t('call.log.recorded'), style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Ledger.warning600)),
              ),
            ],
            const SizedBox(width: 6),
            Text(DateFormat.Hm().format(m.createdAt), style: TextStyle(fontSize: 11, color: scheme.onSurfaceVariant)),
          ]),
        ),
      ),
    );
  }
}

/// Text with tappable http(s) links (never rendered as HTML).
class _LinkText extends StatelessWidget {
  const _LinkText({required this.text, required this.color});
  final String text;
  final Color color;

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
        style: const TextStyle(decoration: TextDecoration.underline),
        recognizer: TapGestureRecognizer()..onTap = () => launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication),
      ));
      last = m.start + url.length;
    }
    if (last < text.length) spans.add(TextSpan(text: text.substring(last)));
    return Text.rich(TextSpan(style: TextStyle(color: color, fontSize: 15), children: spans));
  }
}

class _PendingBubble extends ConsumerWidget {
  const _PendingBubble({required this.item});
  final OutboxItem item;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = ref.watch(tProvider);
    final scheme = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.only(top: 6),
      child: Row(mainAxisAlignment: MainAxisAlignment.end, children: [
        Container(
          constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * 0.78),
          padding: const EdgeInsets.fromLTRB(12, 8, 12, 6),
          decoration: BoxDecoration(
            color: scheme.primary.withValues(alpha: 0.7),
            borderRadius: BorderRadius.circular(12),
            border: item.failed ? Border.all(color: scheme.error, width: 2) : null,
          ),
          child: Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
            Text(item.type == 'like' ? '👍' : (item.text ?? '📎 ${t('message.file')}'), style: TextStyle(color: scheme.onPrimary)),
            if (item.failed)
              Row(mainAxisSize: MainAxisSize.min, children: [
                Text(t('message.failed'), style: TextStyle(color: scheme.onPrimary, fontSize: 12)),
                TextButton(onPressed: () => ref.read(chatProvider.notifier).retry(item), child: Text(t('message.retry'), style: TextStyle(color: scheme.onPrimary))),
                TextButton(onPressed: () => ref.read(chatProvider.notifier).discard(item), child: Text(t('common.discard'), style: TextStyle(color: scheme.onPrimary))),
              ])
            else
              Icon(Icons.schedule, size: 13, color: scheme.onPrimary.withValues(alpha: 0.8)),
          ]),
        ),
      ]),
    );
  }
}

// ---------------------------------------------------------------------------
// Composer
// ---------------------------------------------------------------------------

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
  final _recorder = AudioRecorder();
  final List<_Upload> _uploads = [];
  DateTime? _recordingSince;
  Timer? _tick;
  String? _editingId;

  ChatController get _chat => ref.read(chatProvider.notifier);

  @override
  void didUpdateWidget(covariant _Composer old) {
    super.didUpdateWidget(old);
    if (widget.editing?.id != _editingId) {
      _editingId = widget.editing?.id;
      if (widget.editing != null) _text.text = widget.editing!.text ?? '';
    }
  }

  @override
  void dispose() {
    _tick?.cancel();
    _recorder.dispose();
    _chat.typing(widget.conv.id, false);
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
    _chat.typing(widget.conv.id, false);
    await _chat.send(widget.conv.id, type: 'text', text: value, replyToId: widget.replyTo?.id);
    widget.onCancelContext();
    widget.onSent();
  }

  Future<void> _uploadAndSend(String path, String name, {String? forceType}) async {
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
    }
  }

  Future<void> _attach() async {
    final t = ref.read(tProvider);
    final choice = await showModalBottomSheet<String>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          ListTile(leading: const Icon(Icons.photo_camera_outlined), title: Text(t('mobile.camera')), onTap: () => Navigator.pop(ctx, 'camera')),
          ListTile(leading: const Icon(Icons.photo_library_outlined), title: Text(t('mobile.gallery')), onTap: () => Navigator.pop(ctx, 'gallery')),
          ListTile(leading: const Icon(Icons.insert_drive_file_outlined), title: Text(t('mobile.document')), onTap: () => Navigator.pop(ctx, 'file')),
        ]),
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

  Future<void> _startRecording() async {
    final t = ref.read(tProvider);
    if (!await _recorder.hasPermission()) {
      if (mounted) showInfo(context, t('mobile.permissionMic'));
      return;
    }
    final dir = await getTemporaryDirectory();
    final path = '${dir.path}${Platform.pathSeparator}voice-${DateTime.now().millisecondsSinceEpoch}.m4a';
    await _recorder.start(const RecordConfig(encoder: AudioEncoder.aacLc, bitRate: 64000), path: path);
    setState(() => _recordingSince = DateTime.now());
    _tick = Timer.periodic(const Duration(milliseconds: 500), (_) => setState(() {}));
  }

  Future<void> _stopRecording({required bool send}) async {
    _tick?.cancel();
    final path = await _recorder.stop();
    setState(() => _recordingSince = null);
    if (send && path != null) {
      await _uploadAndSend(path, path.split(Platform.pathSeparator).last, forceType: 'voice');
    } else if (path != null) {
      unawaited(File(path).delete().catchError((_) => File(path)));
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = ref.watch(tProvider);
    final scheme = Theme.of(context).colorScheme;
    final members = ref.watch(chatProvider.select((s) => s.members));
    if (widget.conv.type == 'channel' && widget.conv.myRole != 'admin') {
      return SafeArea(child: Padding(padding: const EdgeInsets.all(14), child: Text(t('chat.channelReadOnly'), textAlign: TextAlign.center)));
    }
    final context0 = widget.editing ?? widget.replyTo;
    return Material(
      color: scheme.surface,
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(8, 6, 8, 6),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            for (final u in _uploads)
              Row(children: [
                const Icon(Icons.attach_file, size: 16),
                Expanded(child: Padding(padding: const EdgeInsets.symmetric(horizontal: 6), child: LinearProgressIndicator(value: u.progress))),
                IconButton(icon: const Icon(Icons.close, size: 16), onPressed: () => u.cancel.cancel()),
              ]),
            if (context0 != null)
              Container(
                margin: const EdgeInsets.only(bottom: 6),
                padding: const EdgeInsets.fromLTRB(10, 4, 0, 4),
                decoration: BoxDecoration(
                  color: scheme.primaryContainer,
                  borderRadius: BorderRadius.circular(6),
                  border: BorderDirectional(start: BorderSide(color: scheme.primary, width: 3)),
                ),
                child: Row(children: [
                  Icon(widget.editing != null ? Icons.edit_outlined : Icons.reply, size: 16),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(widget.editing != null ? t('message.editing') : t('message.replyingTo', {'name': members[context0.senderId]?.name ?? ''}),
                          style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
                      Text(messagePreview(context0, t), maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 13)),
                    ]),
                  ),
                  IconButton(icon: const Icon(Icons.close, size: 18), onPressed: () {
                    if (widget.editing != null) _text.clear();
                    widget.onCancelContext();
                  }),
                ]),
              ),
            if (_recordingSince != null)
              Row(children: [
                IconButton(icon: const Icon(Icons.delete_outline), onPressed: () => _stopRecording(send: false)),
                Expanded(
                  child: Container(
                    height: 40,
                    padding: const EdgeInsets.symmetric(horizontal: 12),
                    alignment: AlignmentDirectional.centerStart,
                    decoration: BoxDecoration(color: scheme.errorContainer, borderRadius: BorderRadius.circular(8)),
                    child: Text(
                      '● ${t('chat.recording')} ${_fmt(DateTime.now().difference(_recordingSince!))}',
                      style: TextStyle(color: scheme.onErrorContainer, fontWeight: FontWeight.w600),
                    ),
                  ),
                ),
                IconButton.filled(icon: const Icon(Icons.send), onPressed: () => _stopRecording(send: true)),
              ])
            else
              Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
                if (widget.editing == null) IconButton(icon: const Icon(Icons.attach_file), onPressed: _attach, tooltip: t('chat.attach')),
                Expanded(
                  child: TextField(
                    key: const Key('composer'),
                    controller: _text,
                    minLines: 1,
                    maxLines: 6,
                    maxLength: 10000,
                    textCapitalization: TextCapitalization.sentences,
                    decoration: InputDecoration(
                      hintText: t('chat.typeMessage'),
                      counterText: '',
                    ),
                    onChanged: (_) {
                      if (widget.editing == null) _chat.typing(widget.conv.id, true);
                      setState(() {});
                    },
                  ),
                ),
                if (_text.text.trim().isNotEmpty)
                  IconButton.filled(key: const Key('send'), icon: Icon(widget.editing != null ? Icons.check : Icons.send), onPressed: _submit)
                else if (widget.editing == null) ...[
                  IconButton(icon: const Icon(Icons.thumb_up_outlined), onPressed: () => _chat.send(widget.conv.id, type: 'like'), tooltip: t('chat.like')),
                  IconButton(icon: const Icon(Icons.mic_none), onPressed: _startRecording, tooltip: t('chat.recordVoice')),
                ],
              ]),
          ]),
        ),
      ),
    );
  }

  String _fmt(Duration d) => '${d.inMinutes.toString().padLeft(2, '0')}:${(d.inSeconds % 60).toString().padLeft(2, '0')}';
}
