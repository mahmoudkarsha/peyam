import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:messenger_mobile/core/config.dart';
import 'package:messenger_mobile/core/i18n.dart';

Map<String, dynamic> _load(String code) => jsonDecode(File('assets/locales/$code.json').readAsStringSync()) as Map<String, dynamic>;

void main() {
  final en = _load('en');

  group('Translations', () {
    test('interpolates placeholders and falls back to English', () {
      final tr = Translations('ku', _load('ku'), en);
      expect(tr.t('chat.userTyping', {'name': 'Sara'}), contains('Sara'));
      expect(tr.t('does.not.exist'), 'does.not.exist');
      expect(tr.t('does.not.exist', {'default': 'fallback'}), 'fallback');
    });

    test('English plurals', () {
      final tr = Translations('en', en, en);
      expect(tr.t('chat.members', {'count': 1}), '1 member');
      expect(tr.t('chat.members', {'count': 3}), '3 members');
    });

    test('Arabic uses CLDR plural categories', () {
      final ar = _load('ar');
      final tr = Translations('ar', ar, en);
      final chat = ar['chat'] as Map<String, dynamic>;
      expect(tr.t('chat.members', {'count': 0}), (chat['members_zero'] as String).replaceAll('{{count}}', '0'));
      expect(tr.t('chat.members', {'count': 2}), (chat['members_two'] as String).replaceAll('{{count}}', '2'));
      expect(tr.t('chat.members', {'count': 5}), (chat['members_few'] as String).replaceAll('{{count}}', '5'));
      expect(tr.t('chat.members', {'count': 11}), (chat['members_many'] as String).replaceAll('{{count}}', '11'));
    });

    test('every locale has the mobile strings', () {
      for (final code in ['ku', 'ar', 'tr', 'en']) {
        final m = _load(code)['mobile'] as Map<String, dynamic>;
        expect(m.keys.toSet(), (en['mobile'] as Map<String, dynamic>).keys.toSet(), reason: code);
      }
    });

    test('Arabic is right-to-left', () {
      expect(isRtl('ar'), isTrue);
      expect(isRtl('ku'), isFalse);
    });
  });

  test('normalizeServerUrl', () {
    expect(normalizeServerUrl('messenger.example.com/'), 'https://messenger.example.com');
    expect(normalizeServerUrl('http://192.168.1.5:8080'), 'http://192.168.1.5:8080');
  });
}
