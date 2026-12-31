import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Keeps the session of this phone (the Keystore on Android, the Keychain on
/// iPhone).
abstract interface class SessionStore {
  /// The stored session token, or null.
  Future<String?> read();

  /// Stores a new token.
  Future<void> write(String token);

  /// Forgets the token.
  Future<void> clear();
}

/// The [SessionStore] on the phone.
class SecureSessionStore implements SessionStore {
  static const _key = 'session_token';
  static const _storage = FlutterSecureStorage(
    iOptions: IOSOptions(
      accessibility: KeychainAccessibility.first_unlock_this_device,
    ),
  );

  @override
  Future<String?> read() => _storage.read(key: _key);

  @override
  Future<void> write(String token) => _storage.write(key: _key, value: token);

  @override
  Future<void> clear() => _storage.delete(key: _key);
}

/// The store; tests override it.
final sessionStoreProvider = Provider<SessionStore>(
  (ref) => SecureSessionStore(),
);
