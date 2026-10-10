import 'dart:convert';

import 'package:flutter/cupertino.dart' show CupertinoLocalizations;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_localizations/flutter_localizations.dart';

/// Supported languages. The JSON files are the web app's translations (single source of
/// truth), copied by `node scripts/sync-mobile-locales.mjs`.
const supportedLocales = [
  (code: 'ku', label: 'Kurdî'),
  (code: 'ar', label: 'العربية'),
  (code: 'tr', label: 'Türkçe'),
  (code: 'en', label: 'English'),
];

bool isRtl(String code) => code == 'ar';

/// i18next-compatible translations: nested keys, `{{placeholders}}`, `_one/_other`
/// plurals (Arabic: CLDR zero/one/two/few/many/other).
class Translations {
  Translations(this.code, this._strings, this._fallback);

  final String code;
  final Map<String, dynamic> _strings;
  final Map<String, dynamic> _fallback;

  static final Map<String, Map<String, dynamic>> _cache = {};

  static Future<Translations> load(String code) async {
    Future<Map<String, dynamic>> read(String c) async =>
        _cache[c] ??= jsonDecode(await rootBundle.loadString('assets/locales/$c.json')) as Map<String, dynamic>;
    return Translations(code, await read(code), await read('en'));
  }

  String t(String key, [Map<String, Object?> args = const {}]) {
    var k = key;
    final count = args['count'];
    if (count is num) {
      final suffixed = '${key}_${_pluralCategory(count)}';
      if (_lookup(_strings, suffixed) != null || _lookup(_fallback, suffixed) != null) {
        k = suffixed;
      } else if (_lookup(_strings, '${key}_other') != null || _lookup(_fallback, '${key}_other') != null) {
        k = '${key}_other';
      }
    }
    final raw = _lookup(_strings, k) ?? _lookup(_fallback, k) ?? args['default']?.toString() ?? key;
    return raw.replaceAllMapped(RegExp(r'\{\{\s*(\w+)\s*\}\}'), (m) => args[m.group(1)]?.toString() ?? '');
  }

  /// True if the key exists (used to map server error codes to messages).
  bool has(String key) => _lookup(_strings, key) != null || _lookup(_fallback, key) != null;

  static String? _lookup(Map<String, dynamic> map, String key) {
    dynamic node = map;
    for (final part in key.split('.')) {
      if (node is Map<String, dynamic> && node.containsKey(part)) {
        node = node[part];
      } else {
        return null;
      }
    }
    return node is String ? node : null;
  }

  String _pluralCategory(num n) {
    if (code == 'ar') {
      final i = n.toInt();
      if (i == 0) return 'zero';
      if (i == 1) return 'one';
      if (i == 2) return 'two';
      final mod = i % 100;
      if (mod >= 3 && mod <= 10) return 'few';
      if (mod >= 11 && mod <= 99) return 'many';
      return 'other';
    }
    return n == 1 ? 'one' : 'other';
  }
}

/// Flutter's Material/Cupertino widgets have no Kurdish (Kurmanji) localization;
/// they fall back to English while our own strings stay Kurdish.
const localizationDelegates = <LocalizationsDelegate<dynamic>>[
  _FallbackMaterialDelegate(),
  _FallbackCupertinoDelegate(),
  GlobalWidgetsLocalizations.delegate,
];

Locale _materialLocale(Locale l) =>
    GlobalMaterialLocalizations.delegate.isSupported(l) ? l : const Locale('en');

class _FallbackMaterialDelegate extends LocalizationsDelegate<MaterialLocalizations> {
  const _FallbackMaterialDelegate();
  @override
  bool isSupported(Locale locale) => true;
  @override
  Future<MaterialLocalizations> load(Locale locale) =>
      GlobalMaterialLocalizations.delegate.load(_materialLocale(locale));
  @override
  bool shouldReload(covariant LocalizationsDelegate<MaterialLocalizations> old) => false;
}

class _FallbackCupertinoDelegate extends LocalizationsDelegate<CupertinoLocalizations> {
  const _FallbackCupertinoDelegate();
  @override
  bool isSupported(Locale locale) => true;
  @override
  Future<CupertinoLocalizations> load(Locale locale) => GlobalCupertinoLocalizations.delegate
      .load(GlobalCupertinoLocalizations.delegate.isSupported(locale) ? locale : const Locale('en'));
  @override
  bool shouldReload(covariant LocalizationsDelegate<CupertinoLocalizations> old) => false;
}
