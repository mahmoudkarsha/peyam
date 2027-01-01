import 'dart:ui';

/// The languages of the app, with their own names.
const languages = {
  'ku': 'Kurdî',
  'ar': 'العربية',
  'tr': 'Türkçe',
  'en': 'English',
};

/// The [chosen] language, or else the phone's first one if the app has it, or
/// else English.
Locale resolveLocale(String? chosen, List<Locale> phone) {
  if (languages.containsKey(chosen)) return Locale(chosen!);
  final first = phone.isEmpty ? null : phone.first.languageCode;
  return Locale(languages.containsKey(first) ? first! : 'en');
}
