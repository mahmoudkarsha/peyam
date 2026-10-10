import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Build-time default, e.g. `flutter run --dart-define=SERVER_URL=https://messenger.example.com`.
const String kDefaultServerUrl = String.fromEnvironment('SERVER_URL', defaultValue: '');

/// Persistent app configuration: server address (prefs) and session token (secure storage).
class AppConfig {
  AppConfig._(this._prefs);

  static const _serverKey = 'server_url';
  static const _tokenKey = 'session_token';
  static const _localeKey = 'locale';
  static const _secure = FlutterSecureStorage();

  final SharedPreferences _prefs;

  static Future<AppConfig> load() async => AppConfig._(await SharedPreferences.getInstance());

  SharedPreferences get prefs => _prefs;

  String? get serverUrl {
    final saved = _prefs.getString(_serverKey);
    if (saved != null && saved.isNotEmpty) return saved;
    return kDefaultServerUrl.isEmpty ? null : kDefaultServerUrl;
  }

  Future<void> setServerUrl(String url) => _prefs.setString(_serverKey, normalizeServerUrl(url));

  String? get locale => _prefs.getString(_localeKey);
  Future<void> setLocale(String code) => _prefs.setString(_localeKey, code);

  Future<String?> readToken() => _secure.read(key: _tokenKey);
  Future<void> writeToken(String token) => _secure.write(key: _tokenKey, value: token);
  Future<void> clearToken() => _secure.delete(key: _tokenKey);
}

/// "messenger.example.com/" -> "https://messenger.example.com"
String normalizeServerUrl(String input) {
  var url = input.trim();
  if (url.isEmpty) return url;
  if (!url.startsWith('http://') && !url.startsWith('https://')) url = 'https://$url';
  while (url.endsWith('/')) {
    url = url.substring(0, url.length - 1);
  }
  return url;
}
