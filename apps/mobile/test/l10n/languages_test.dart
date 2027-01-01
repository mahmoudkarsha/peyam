import 'dart:convert';
import 'dart:io';

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/shared/errors/generated/error_code.dart';
import 'package:mobile/shared/i18n/languages.dart';
import 'package:mobile/ui/core/ui/dates.dart';
import 'package:mobile/ui/core/ui/error_texts.dart';
import 'package:mobile/ui/core/ui/kurdish_localizations.dart';

import '../../testing/fakes/api_error.dart';

Map<String, Object?> arb(String language) =>
    jsonDecode(File('lib/l10n/app_$language.arb').readAsStringSync())
        as Map<String, Object?>;

Set<String> keys(String language) => {
  for (final key in arb(language).keys)
    if (!key.startsWith('@')) key,
};

void main() {
  test('all four languages have the same keys', () {
    for (final language in languages.keys) {
      expect(keys(language), keys('en'), reason: language);
    }
  });

  test('no text names the platform', () {
    // Not Kurmanji: there "peyam" is the everyday word for a message.
    for (final language in ['en', 'tr', 'ar']) {
      expect(
        arb(language).values.join(' ').toLowerCase(),
        isNot(matches(RegExp('peyam|newstarters'))),
      );
    }
  });

  test('the language is the chosen one, the phone\'s, or English', () {
    const german = Locale('de');
    const turkish = Locale('tr', 'TR');

    expect(resolveLocale('ku', [turkish]), const Locale('ku'));
    expect(resolveLocale(null, [turkish, german]), const Locale('tr'));
    expect(resolveLocale(null, [german, turkish]), const Locale('en'));
    expect(resolveLocale('xx', const []), const Locale('en'));
  });

  test('every error code and field code has a text', () {
    for (final language in languages.keys) {
      final l10n = lookupAppLocalizations(Locale(language));
      for (final code in ErrorCode.values) {
        expect(codeText(l10n, null, code), isNotEmpty);
      }
      expect(codeText(l10n, 'INVALID_CODE'), l10n.errorInvalidCode);
      expect(codeText(l10n, 'SOMETHING_NEW'), l10n.errorInternalError);
      expect(failureText(l10n, Exception()), l10n.errorInternalError);
      for (final code in [
        'REQUIRED',
        'TOO_SHORT',
        'TOO_LONG',
        'TOO_SMALL',
        'TOO_LARGE',
        'NOT_ALLOWED',
        'UNKNOWN_FIELD',
        'WRONG_FORMAT',
      ]) {
        expect(fieldErrorText(l10n, code), isNotEmpty);
      }
    }
  });

  test('an error without an answer says that there is no connection', () {
    final l10n = lookupAppLocalizations(const Locale('en'));
    expect(errorText(l10n, testApiError()), l10n.errorNoConnection);
  });

  test('how long ago, in every language', () async {
    await initializeDateFormatting();
    final now = DateTime(2027, 1, 20, 12);
    final en = lookupAppLocalizations(const Locale('en'));

    String ago(Duration passed) => timeAgo(en, now.subtract(passed), now: now);

    expect(ago(const Duration(seconds: 5)), 'just now');
    expect(ago(const Duration(minutes: 5)), '5 minutes ago');
    expect(ago(const Duration(hours: 1)), '1 hour ago');
    expect(ago(const Duration(days: 1)), 'yesterday');
    expect(ago(const Duration(days: 30)), 'Dec 21, 2026');

    final ku = lookupAppLocalizations(const Locale('ku'));
    expect(formatDate(ku, DateTime(2027, 5, 5)), '5 Gulan 2027');
    for (final language in languages.keys) {
      final l10n = lookupAppLocalizations(Locale(language));
      for (final count in [1, 2, 5, 11]) {
        expect(l10n.timeMinutesAgo(count), isNotEmpty);
        expect(l10n.timeHoursAgo(count), isNotEmpty);
        expect(l10n.timeDaysAgo(count), isNotEmpty);
      }
    }
  });

  testWidgets('Flutter\'s own widgets speak Kurmanji', (tester) async {
    for (final delegate in kurdishDelegates) {
      expect(delegate.isSupported(const Locale('ku')), isTrue);
      expect(delegate.isSupported(const Locale('en')), isFalse);
    }
    final dynamic material = await kurdishDelegates.first.load(
      const Locale('ku'),
    );
    final dynamic cupertino = await kurdishDelegates.last.load(
      const Locale('ku'),
    );
    final l10n = lookupAppLocalizations(const Locale('ku'));
    for (final dynamic texts in [material, cupertino]) {
      expect(texts.copyButtonLabel, l10n.copyButton);
      expect(texts.cutButtonLabel, l10n.cutButton);
      expect(texts.pasteButtonLabel, l10n.pasteButton);
      expect(texts.selectAllButtonLabel, l10n.selectAllButton);
      expect(texts.modalBarrierDismissLabel, l10n.closeButton);
    }
    expect(material.backButtonTooltip, l10n.backButton);
    expect(material.closeButtonTooltip, l10n.closeButton);
    expect(material.cancelButtonLabel, l10n.cancelButton);
    expect(material.okButtonLabel, l10n.okButton);
    expect(material.showMenuTooltip, l10n.menuButton);
    expect(material.popupMenuLabel, l10n.menuButton);
  });
}
