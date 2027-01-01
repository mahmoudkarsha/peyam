import 'dart:ui';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/shared/i18n/languages.dart';
import 'package:mobile/shared/settings/settings_store.dart';

/// The phone's languages, in the order the user prefers them.
final phoneLocalesProvider = Provider<List<Locale>>(
  (ref) => PlatformDispatcher.instance.locales,
);

/// The language of the app.
final localeProvider = NotifierProvider<LocaleController, Locale>(
  LocaleController.new,
);

/// Remembers the language that the user chose.
class LocaleController extends Notifier<Locale> {
  @override
  Locale build() => resolveLocale(
    ref.watch(settingsStoreProvider).getString(languageKey),
    ref.watch(phoneLocalesProvider),
  );

  /// Changes the language at once, and keeps it for the next start.
  Future<void> choose(String code) async {
    await ref.read(settingsStoreProvider).setString(languageKey, code);
    state = Locale(code);
  }
}
