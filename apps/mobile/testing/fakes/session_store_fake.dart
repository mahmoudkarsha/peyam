import 'package:mobile/data/services/session_store.dart';

/// The token in memory.
class SessionStoreFake implements SessionStore {
  /// Starts with [token].
  SessionStoreFake([this.token]);

  /// The stored token.
  String? token;

  @override
  Future<String?> read() async => token;

  @override
  Future<void> write(String token) async => this.token = token;

  @override
  Future<void> clear() async => token = null;
}
