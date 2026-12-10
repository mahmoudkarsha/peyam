import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart' hide TextDirection;
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../core/models.dart';
import '../state/session.dart';
import 'theme.dart';

typedef Tr = String Function(String key, [Map<String, Object?> args]);


/// Avatar colours, as the web's UserAvatar: a tint and a text colour on the seed's hue.
(Color, Color) avatarColors(BuildContext context, String seed) {
  final h = hueFor(seed).toDouble();
  return AppColors.of(context).dark
      ? (oklch(0.34, 0.08, h), oklch(0.9, 0.07, h))
      : (oklch(0.93, 0.05, h), oklch(0.42, 0.14, h));
}

String initials(String name) {
  final parts = name.trim().split(RegExp(r'\s+')).where((p) => p.isNotEmpty).toList();
  if (parts.isEmpty) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[1][0] : '')).toUpperCase();
}

/// Circle avatar with authenticated image loading, initials fallback and online dot.
class Avatar extends ConsumerWidget {
  const Avatar({super.key, required this.name, this.url, this.seed, this.size = 44, this.online = false, this.icon});

  final String name;
  final String? url;
  final String? seed;
  final double size;
  final bool online;
  final IconData? icon;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final api = ref.watch(sessionProvider.select((s) => s.api));
    final (bg, color) = avatarColors(context, seed ?? name);
    final fallback = Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(color: bg, shape: BoxShape.circle),
      child: icon != null
          ? Icon(icon, color: color, size: size * 0.45)
          : Text(initials(name), style: TextStyle(color: color, fontWeight: FontWeight.w600, fontSize: size * 0.36)),
    );
    final img = url == null || api == null
        ? fallback
        : ClipOval(
            child: CachedNetworkImage(
              imageUrl: api.absolute(url!),
              httpHeaders: api.mediaHeaders,
              width: size,
              height: size,
              fit: BoxFit.cover,
              placeholder: (_, _) => fallback,
              errorWidget: (_, _, _) => fallback,
            ),
          );
    return SizedBox(
      width: size,
      height: size,
      child: Stack(children: [
        img,
        if (online)
          PositionedDirectional(
            end: 0,
            bottom: 0,
            child: Container(
              width: size * 0.28,
              height: size * 0.28,
              decoration: BoxDecoration(
                color: AppColors.of(context).online,
                shape: BoxShape.circle,
                border: Border.all(color: AppColors.of(context).background, width: 2),
              ),
            ),
          ),
      ]),
    );
  }
}

String conversationTitle(Conversation c, String me, Map<String, MemberProfile> members, Tr t) {
  if (c.isDirect) {
    final p = c.peerId(me);
    return (p != null ? members[p]?.name : null) ?? t('chat.unknownUser');
  }
  return c.name ?? t('chat.untitled');
}

String? conversationAvatar(Conversation c, String me, Map<String, MemberProfile> members) {
  if (c.isDirect) {
    final p = c.peerId(me);
    return p == null ? null : members[p]?.image;
  }
  return c.avatarFileId == null ? null : '/api/files/${c.avatarFileId}';
}

IconData? conversationIcon(Conversation c) =>
    c.type == 'channel' ? LucideIcons.megaphone : (c.type == 'group' ? LucideIcons.users : null);

/// "3 minutes 20 seconds": at most two units, plural forms per locale.
String formatDuration(int totalSec, Tr t) {
  final sec = totalSec < 0 ? 0 : totalSec;
  final h = sec ~/ 3600;
  final m = (sec % 3600) ~/ 60;
  final s = sec % 60;
  if (h > 0) return [t('units.hours', {'count': h}), if (m > 0) t('units.minutes', {'count': m})].join(' ');
  if (m > 0) return [t('units.minutes', {'count': m}), if (s > 0) t('units.seconds', {'count': s})].join(' ');
  return t('units.seconds', {'count': s});
}

/// Text of a `call` message: "Missed video call", "Voice call · 2 minutes".
/// Never mentions where a recording is.
String callLabel(CallSummary call, bool isMe, Tr t) {
  if (call.missed) {
    if (isMe) return t(call.video ? 'call.log.noAnswerVideo' : 'call.log.noAnswerVoice');
    return t(call.video ? 'call.log.missedVideo' : 'call.log.missedVoice');
  }
  return '${t(call.video ? 'call.log.video' : 'call.log.voice')} · ${formatDuration(call.durationSec, t)}';
}

String messagePreview(Message? m, Tr t, {String? me}) {
  if (m == null) return '';
  if (m.deleted) return t('message.deleted');
  switch (m.type) {
    case 'call':
      return '📞 ${m.call != null ? callLabel(m.call!, m.senderId == me, t) : t('call.title')}';
    case 'text':
    case 'system':
      return m.text ?? '';
    case 'like':
      return '👍';
    case 'image':
      return '🖼 ${t('message.photo')}';
    case 'voice':
    case 'audio':
      return '🎤 ${t('message.voice')}';
    case 'video':
      return '🎬 ${t('message.video')}';
    default:
      return '📎 ${m.file?.name ?? t('message.file')}';
  }
}

String listTime(DateTime? d, String locale) {
  if (d == null) return '';
  final now = DateTime.now();
  if (d.year == now.year && d.month == now.month && d.day == now.day) return DateFormat.Hm().format(d);
  if (now.difference(d).inDays < 6) return DateFormat.E(_intlLocale(locale)).format(d);
  return DateFormat('dd/MM/yy').format(d);
}

String dayLabel(DateTime d, String locale, Tr t) {
  final now = DateTime.now();
  final today = DateTime(now.year, now.month, now.day);
  final day = DateTime(d.year, d.month, d.day);
  if (day == today) return t('time.today');
  if (day == today.subtract(const Duration(days: 1))) return t('time.yesterday');
  return DateFormat.yMMMMEEEEd(_intlLocale(locale)).format(d);
}

String lastSeenLabel(Presence? p, Tr t) {
  if (p == null) return t('presence.offline');
  if (p.online) return t('presence.online');
  if (p.lastSeen == null) return t('presence.offline');
  final diff = DateTime.now().difference(p.lastSeen!);
  final rel = diff.inMinutes < 1
      ? '<1m'
      : diff.inHours < 1
          ? '${diff.inMinutes}m'
          : diff.inDays < 1
              ? '${diff.inHours}h'
              : DateFormat('dd/MM HH:mm').format(p.lastSeen!);
  return t('presence.lastSeen', {'time': rel});
}

String fileSize(int bytes) {
  if (bytes < 1024) return '$bytes B';
  if (bytes < 1024 * 1024) return '${(bytes / 1024).toStringAsFixed(0)} KB';
  if (bytes < 1024 * 1024 * 1024) return '${(bytes / 1024 / 1024).toStringAsFixed(1)} MB';
  return '${(bytes / 1024 / 1024 / 1024).toStringAsFixed(2)} GB';
}

/// intl has no Kurmanji date symbols; English names are used for 'ku'.
String _intlLocale(String code) => code == 'ku' ? 'en' : code;

void showError(BuildContext context, Object err, Tr t) {
  final c = AppColors.of(context);
  ScaffoldMessenger.of(context).showSnackBar(SnackBar(
    content: Row(children: [
      Icon(LucideIcons.circleAlert, size: 18, color: c.destructive),
      const SizedBox(width: 10),
      Expanded(child: Text(errorText(err, t))),
    ]),
  ));
}

void showInfo(BuildContext context, String text) {
  ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));
}

Future<bool> confirm(BuildContext context, {required String title, String? body, required String action, required Tr t, bool danger = false}) async {
  final ok = await showDialog<bool>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: Text(title),
      content: body == null ? null : Text(body),
      actions: [
        OutlinedButton(onPressed: () => Navigator.pop(ctx, false), child: Text(t('common.cancel'))),
        FilledButton(
          style: danger ? FilledButton.styleFrom(backgroundColor: AppColors.of(ctx).destructive, foregroundColor: Colors.white) : null,
          onPressed: () => Navigator.pop(ctx, true),
          child: Text(action),
        ),
      ],
    ),
  );
  return ok ?? false;
}

/// Back button with Lucide's chevron, mirrored in RTL.
class AppBackButton extends StatelessWidget {
  const AppBackButton({super.key, this.onPressed});
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) => IconButton(
        onPressed: onPressed ?? () => Navigator.of(context).maybePop(),
        tooltip: MaterialLocalizations.of(context).backButtonTooltip,
        icon: Transform.flip(
          flipX: Directionality.of(context) == TextDirection.rtl,
          child: Icon(LucideIcons.chevronLeft, color: AppColors.of(context).foreground, size: 24),
        ),
      );
}

final _rtlChar = RegExp(r'[\u0591-\u07FF\u08A0-\u08FF\uFB1D-\uFDFD\uFE70-\uFEFC]');
final _ltrChar = RegExp(r'[A-Za-z\u00C0-\u02B8\u0370-\u052F\u1E00-\u1FFF]');

/// Direction of user-written text from its first strong character (like HTML `dir="auto"`),
/// so an English message in the Arabic UI keeps its punctuation in place. Null when the
/// text has no strong character (emoji, numbers), which keeps the surrounding direction.
TextDirection? textDirOf(String text) {
  for (final r in text.runes) {
    final ch = String.fromCharCode(r);
    if (_rtlChar.hasMatch(ch)) return TextDirection.rtl;
    if (_ltrChar.hasMatch(ch)) return TextDirection.ltr;
  }
  return null;
}

/// `@handle` wrapped in a left-to-right isolate, so the `@` stays in front in RTL layouts.
String atHandle(String? handle) => '\u2066@${handle ?? ''}\u2069';

