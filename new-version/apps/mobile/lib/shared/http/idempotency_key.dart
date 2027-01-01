import 'dart:math';

import 'package:mobile/shared/errors/api_error.dart';

/// The `Idempotency-Key` of something that must happen only once, such as
/// creating an order (API-DES-05).
///
/// The API does the work once for each key. So the key stays the same when no
/// answer came, because the order may exist already. After any answer, the next
/// try gets a new one.
class IdempotencyKey {
  String _value = _newKey();

  /// Runs [send] with the key.
  Future<T> use<T>(Future<T> Function(String key) send) async {
    var keep = false;
    try {
      return await send(_value);
    } on ApiError catch (error) {
      keep = error.hasNoAnswer;
      rethrow;
    } finally {
      if (!keep) _value = _newKey();
    }
  }

  /// A random UUID, version 4.
  static String _newKey() {
    final random = Random.secure();
    final bytes = List.generate(16, (_) => random.nextInt(256));
    bytes[6] = bytes[6] & 0x0f | 0x40;
    bytes[8] = bytes[8] & 0x3f | 0x80;
    final hex = bytes
        .map((byte) => byte.toRadixString(16).padLeft(2, '0'))
        .join();
    return [
      for (final (start, end) in [
        (0, 8),
        (8, 12),
        (12, 16),
        (16, 20),
        (20, 32),
      ])
        hex.substring(start, end),
    ].join('-');
  }
}
