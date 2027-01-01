import 'package:intl/intl.dart' as intl;
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/ui/core/ui/dates.dart';

/// A short word for a message without text.
String typeName(AppLocalizations l10n, MessageType type) => switch (type) {
  MessageType.image => l10n.messagePhoto,
  MessageType.voice || MessageType.audio => l10n.messageVoice,
  MessageType.video => l10n.messageVideo,
  MessageType.like => '👍',
  MessageType.call => l10n.callTitle,
  _ => l10n.messageFile,
};

/// One line about a message, for lists and quotes, as [userId] reads it.
String previewOf(
  AppLocalizations l10n,
  Message message, {
  required String userId,
}) {
  if (message.isDeleted) return l10n.messageDeleted;
  if (message.call case final call?) {
    // The sender of the message of a call is who started it.
    return callText(l10n, call, isMine: message.sender.userId == userId);
  }
  final text = message.text;
  if (text != null && text.isNotEmpty) return text;
  return typeName(l10n, message.type);
}

/// What a call was. With [isMine] the reader started it: a call that nobody
/// answered wasn't missed by them.
String callText(
  AppLocalizations l10n,
  CallRecord call, {
  required bool isMine,
}) => [
  if (call.missed && isMine)
    call.video ? l10n.callNoAnswerVideo : l10n.callNoAnswerVoice
  else if (call.missed)
    '${l10n.callMissed} · ${call.video ? l10n.callVideo : l10n.callVoice}'
  else ...[
    call.video ? l10n.callVideo : l10n.callVoice,
    formatDuration(call.duration),
  ],
  if (call.recorded) l10n.callRecorded,
].join(' · ');

/// Minutes and seconds, such as 2:05, and from an hour on 1:01:00.
String formatDuration(Duration duration) {
  final hours = duration.inHours;
  final minutes = duration.inMinutes % 60;
  final seconds = (duration.inSeconds % 60).toString().padLeft(2, '0');
  return hours > 0
      ? '$hours:${minutes.toString().padLeft(2, '0')}:$seconds'
      : '$minutes:$seconds';
}

/// The time of today, otherwise the date.
String formatMoment(BuildContext context, DateTime time) {
  final local = time.toLocal();
  final now = DateTime.now();
  return local.year == now.year &&
          local.month == now.month &&
          local.day == now.day
      ? formatTime(context, local)
      : formatDate(AppLocalizations.of(context), local);
}

/// For the list of conversations: the time of today, the weekday for the six
/// days before, then the date.
String formatListMoment(BuildContext context, DateTime time) {
  final local = time.toLocal();
  final now = DateTime.now();
  // Days of the calendar, not spans of 24 hours.
  final days = DateTime.utc(
    now.year,
    now.month,
    now.day,
  ).difference(DateTime.utc(local.year, local.month, local.day)).inDays;
  return days > 0 && days < 7
      ? weekdayName(AppLocalizations.of(context), local)
      : formatMoment(context, time);
}

/// Online, or when somebody was last there.
String presenceText(
  AppLocalizations l10n, {
  required bool isOnline,
  DateTime? lastSeen,
}) => isOnline
    ? l10n.online
    : lastSeen == null
    ? l10n.offline
    : l10n.lastSeen(timeAgo(l10n, lastSeen));

/// Whether a text is one to three emoji and nothing else.
bool isEmojiOnly(String text) {
  final signs = text.trim().characters;
  if (signs.isEmpty || signs.length > 3) return false;
  return signs.every((sign) {
    final first = sign.runes.first;
    return (first >= 0x1f000 && first <= 0x1faff) ||
        (first >= 0x2600 && first <= 0x27bf) ||
        (first >= 0x2b00 && first <= 0x2bff) ||
        // A digit in a key.
        sign.runes.contains(0x20e3);
  });
}

/// Hours and minutes in the app's language.
String formatTime(BuildContext context, DateTime time) =>
    MaterialLocalizations.of(context).formatTimeOfDay(
      TimeOfDay.fromDateTime(time.toLocal()),
      alwaysUse24HourFormat: true,
    );

/// A size such as "2.4 MB".
String formatSize(int bytes) {
  if (bytes < 1024) return '$bytes B';
  if (bytes < 1024 * 1024) return '${(bytes / 1024).round()} KB';
  return '${(bytes / 1024 / 1024).toStringAsFixed(1)} MB';
}

/// The direction of a text that somebody wrote, whatever the app's language.
TextDirection directionOf(String text) =>
    intl.Bidi.detectRtlDirectionality(text)
    ? TextDirection.rtl
    : TextDirection.ltr;
