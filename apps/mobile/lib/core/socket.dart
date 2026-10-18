import 'dart:async';

import 'package:socket_io_client/socket_io_client.dart' as io;

import 'models.dart' show callProtocolVersion;

class SocketAckException implements Exception {
  SocketAckException(this.message, [this.code, this.data = const {}]);
  final String message;
  final String? code;

  /// Extra fields of a failed ack, e.g. `callId` with CALL_IN_PROGRESS.
  final Map<String, dynamic> data;
  @override
  String toString() => message;
}

/// Socket.IO connection authenticated with the bearer token (`auth: { token }`).
/// Rooms are joined by the server; identity is never sent in payloads.
/// `callProtocol` tells the server this app speaks SFU calls and P2P screen sharing.
class ChatSocket {
  ChatSocket(String baseUrl, String token)
      : socket = io.io(
          baseUrl,
          io.OptionBuilder()
              .setPath('/socket.io')
              .setTransports(['websocket'])
              .setAuth({'token': token, 'callProtocol': callProtocolVersion})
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
    return parseAck(res);
  }
}

/// Result of an ack: the data on `{ ok: true }`, otherwise throws [SocketAckException]
/// with the code and any extra fields (top level or in `data`).
dynamic parseAck(dynamic res) {
  if (res is Map && res['ok'] == true) return res['data'] ?? res['message'];
  if (res is Map) {
    final extra = <String, dynamic>{
      if (res['data'] is Map) ...Map<String, dynamic>.from(res['data'] as Map),
      for (final e in res.entries)
        if (!const {'ok', 'error', 'code', 'data'}.contains(e.key)) e.key.toString(): e.value,
    };
    throw SocketAckException(res['error']?.toString() ?? 'Failed', res['code']?.toString(), extra);
  }
  throw SocketAckException('Unexpected response');
}
