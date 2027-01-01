import 'package:intl/intl.dart' as intl;
import 'package:mobile/l10n/generated/app_localizations.dart';

/// Kurmanji has no date data in `intl`, so its months are here.
const _kurdishMonths = [
  'Rêbendan',
  'Reşemî',
  'Adar',
  'Avrêl',
  'Gulan',
  'Pûşper',
  'Tîrmeh',
  'Gelawêj',
  'Îlon',
  'Kewçêr',
  'Sermawez',
  'Berfanbar',
];

/// Kurmanji weekdays, from Monday.
const _kurdishWeekdays = [
  'Duşem',
  'Sêşem',
  'Çarşem',
  'Pêncşem',
  'În',
  'Şemî',
  'Yekşem',
];

/// The weekday of a date in the app's language, short where there is a short
/// one.
String weekdayName(AppLocalizations l10n, DateTime date) {
  final local = date.toLocal();
  return l10n.localeName == 'ku'
      ? _kurdishWeekdays[local.weekday - 1]
      : intl.DateFormat.E(l10n.localeName).format(local);
}

/// A date in the app's language, such as "5 Gulan 2027".
String formatDate(AppLocalizations l10n, DateTime date) {
  final local = date.toLocal();
  return l10n.localeName == 'ku'
      ? '${local.day} ${_kurdishMonths[local.month - 1]} ${local.year}'
      : intl.DateFormat.yMMMd(l10n.localeName).format(local);
}

/// How long ago [time] was, such as "5 minutes ago". From a week on, the date.
String timeAgo(AppLocalizations l10n, DateTime time, {DateTime? now}) {
  final passed = (now ?? DateTime.now()).difference(time);
  if (passed.inMinutes < 1) return l10n.timeJustNow;
  if (passed.inHours < 1) return l10n.timeMinutesAgo(passed.inMinutes);
  if (passed.inDays < 1) return l10n.timeHoursAgo(passed.inHours);
  if (passed.inDays < 7) return l10n.timeDaysAgo(passed.inDays);
  return formatDate(l10n, time);
}
