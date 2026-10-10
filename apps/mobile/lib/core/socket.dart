import 'dart:async';

import 'package:socket_io_client/socket_io_client.dart' as io;

class SocketAckException implements Exception {
  SocketAckException(this.message, [this.code]);
  final String message;
  final String? code;
  @override
  String toString() => message;
}

/// Socket.IO connection authenticated with the bearer token (`auth: { token }`).
/// Rooms are joined by the server; identity is never sent in payloads.
class ChatSocket {
  ChatSocket(String baseUrl, String token)
      : socket = io.io(
          baseUrl,
          io.OptionBuilder()
              .setPath('/socket.io')
              .setTransports(['websocket'])
              .setAuth({'token': token})
              .disableAutoConnect()
              .enableReconnection()
              .setReconnectionDelay(1000)
              .setReconnectionDelayMax(10000)
              .enableForceNew()
              .build(),
        );

  final io.Socket socket;

  bool get connected => socket.connected;

  void connect() => socket.connect();

  void dispose() {
    socket.clearListeners();
    socket.dispose();
  }

  void on(String event, void Function(dynamic data) handler) => socket.on(event, handler);

  void emit(String event, Map<String, dynamic> payload) => socket.emit(event, payload);

  /// Emits and waits for `{ ok, data | message | error, code }`.
  Future<dynamic> request(String event, Map<String, dynamic> payload, {Duration timeout = const Duration(seconds: 10)}) async {
    final res = await socket.emitWithAckAsync(event, payload).timeout(
          timeout,
          onTimeout: () => throw SocketAckException('Request timed out', 'TIMEOUT'),
        );
    if (res is Map && res['ok'] == true) return res['data'] ?? res['message'];
    if (res is Map) throw SocketAckException(res['error']?.toString() ?? 'Failed', res['code']?.toString());
    throw SocketAckException('Unexpected response');
  }
}
