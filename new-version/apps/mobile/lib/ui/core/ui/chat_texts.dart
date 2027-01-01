import 'package:intl/intl.dart' as intl;
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/l10n/app_localizations.dart';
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

/// One line about a message, for lists and quotes.
String previewOf(AppLocalizations l10n, Message message) {
  if (message.isDeleted) return l10n.messageDeleted;
  if (message.call case final call?) return callText(l10n, call);
  final text = message.text;
  if (text != null && text.isNotEmpty) return text;
  return typeName(l10n, message.type);
}

/// What a call was.
String callText(AppLocalizations l10n, CallRecord call) {
  final kind = call.video ? l10n.callVideo : l10n.callVoice;
  final seconds = call.duration.inSeconds;
  return [
    if (call.missed) l10n.callMissed else kind,
    if (!call.missed) formatDuration(call.duration),
    if (call.recorded) l10n.callRecorded,
    if (call.missed && seconds == 0) kind,
  ].join(' · ');
}

/// Minutes and seconds, such as 2:05.
String formatDuration(Duration duration) {
  final minutes = duration.inMinutes;
  final seconds = (duration.inSeconds % 60).toString().padLeft(2, '0');
  return '$minutes:$seconds';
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
