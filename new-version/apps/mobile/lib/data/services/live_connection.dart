import 'dart:async';
import 'dart:math';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:socket_io_client/socket_io_client.dart' as io;

/// A message of the live connection (`contracts/asyncapi.yaml`).
typedef LiveEvent = ({String type, Map<String, dynamic> data});

/// Where the live connection goes, and its ticket for one connection.
typedef Ticket = ({String url, String ticket});

/// The one live connection of the app.
abstract interface class LiveConnection {
  /// What the server sends, except `ENDED`.
  Stream<LiveEvent> get events;

  /// True after `READY`, false when the connection is gone.
  Stream<bool> get connected;

  /// The reasons of `ENDED` after which nothing connects again by itself.
  Stream<String> get ended;

  /// Whether `READY` came.
  bool get isConnected;

  /// Connects, and keeps connecting.
  void start();

  /// Closes, and stays closed.
  void stop();

  /// Tries again at once: the app came back to the front.
  void reconnectNow();

  /// Sends and gives the answer; null when nothing came back.
  Future<Map<String, dynamic>?> send(String type, Map<String, dynamic> data);
}

/// The reasons after which a new ticket is asked for. The answer to a login
/// without its second step leads to the setup.
const reconnectReasons = {
  'SERVER_STOPPING',
  'ORGANIZATION_CHANGED',
  'SECOND_STEP_REQUIRED',
};

/// [LiveConnection] over Socket.IO 4. Every connection has a ticket of its own,
/// so the library's own reconnection is off.
class SocketLiveConnection implements LiveConnection {
  /// `ticket` asks `POST /v1/live-tickets`.
  SocketLiveConnection({required this._ticket, this._newSocket = _socket});

  final Future<Ticket> Function() _ticket;
  final io.Socket Function(String url, String ticket) _newSocket;
  final _events = StreamController<LiveEvent>.broadcast(sync: true);
  final _connected = StreamController<bool>.broadcast(sync: true);
  final _ended = StreamController<String>.broadcast(sync: true);
  final _random = Random();

  io.Socket? _current;
  Timer? _retry;
  int _attempt = 0;
  int _generation = 0;
  bool _wanted = false;
  bool _ready = false;
  bool _connecting = false;

  static io.Socket _socket(String url, String ticket) => io.io(
    url,
    io.OptionBuilder()
        .setPath('/v1/live')
        .setTransports(['websocket'])
        .setAuth({'ticket': ticket})
        .disableReconnection()
        .disableAutoConnect()
        .enableForceNew()
        .build(),
  );

  @override
  Stream<LiveEvent> get events => _events.stream;

  @override
  Stream<bool> get connected => _connected.stream;

  @override
  Stream<String> get ended => _ended.stream;

  @override
  bool get isConnected => _ready;

  @override
  void start() {
    if (_wanted) return;
    _wanted = true;
    _attempt = 0;
    unawaited(_connect());
  }

  @override
  void stop() {
    _wanted = false;
    _close();
  }

  @override
  void reconnectNow() {
    if (!_wanted || _ready || _connecting) return;
    _attempt = 0;
    unawaited(_connect());
  }

  void _close() {
    _generation++;
    _retry?.cancel();
    _connecting = false;
    _current?.dispose();
    _current = null;
    _setReady(false);
  }

  void _setReady(bool value) {
    if (_ready == value) return;
    _ready = value;
    _connected.add(value);
  }

  /// 1, 2, 4 and so on up to 30 seconds, plus a random part.
  void _later() {
    _close();
    if (!_wanted) return;
    final seconds = min(30, 1 << min(_attempt++, 5));
    _retry = Timer(
      Duration(milliseconds: seconds * 1000 + _random.nextInt(1000)),
      () => unawaited(_connect()),
    );
  }

  Future<void> _connect() async {
    _close();
    final generation = _generation;
    _connecting = true;
    final Ticket ticket;
    try {
      ticket = await _ticket();
    } on Exception {
      if (generation == _generation) _later();
      return;
    }
    if (generation != _generation || !_wanted) return;
    final socket = _newSocket(ticket.url, ticket.ticket);
    _current = socket;
    socket
      ..onAny((type, data) {
        if (generation != _generation) return;
        _receive(type, data);
      })
      ..onConnectError((_) {
        if (generation == _generation) _later();
      })
      ..onDisconnect((_) {
        if (generation == _generation) _later();
      })
      ..connect();
  }

  void _receive(String type, Object? data) {
    // The client passes its own events to `onAny` too.
    if (!RegExp(r'^[A-Z_]+$').hasMatch(type)) return;
    final body = data is Map
        ? data.cast<String, dynamic>()
        : <String, dynamic>{};
    if (type == 'ENDED') {
      final reason = '${body['reason']}';
      if (reconnectReasons.contains(reason)) {
        _later();
      } else {
        _wanted = false;
        _close();
        _ended.add(reason);
      }
      return;
    }
    if (type == 'READY') {
      _attempt = 0;
      _connecting = false;
      _setReady(true);
    }
    _events.add((type: type, data: body));
  }

  @override
  Future<Map<String, dynamic>?> send(
    String type,
    Map<String, dynamic> data,
  ) async {
    final socket = _current;
    if (socket == null || !_ready) return null;
    final answer = Completer<Map<String, dynamic>?>();
    socket.emitWithAck(
      type,
      data,
      ack: (Object? reply) {
        if (answer.isCompleted) return;
        answer.complete(reply is Map ? reply.cast<String, dynamic>() : null);
      },
    );
    return answer.future.timeout(
      const Duration(seconds: 10),
      onTimeout: () => null,
    );
  }
}

/// The live connection; tests override it.
final liveConnectionProvider = Provider<LiveConnection>((ref) {
  final tickets = ref.watch(apiClientProvider).sdk.getLiveTicketsApi();
  final connection = SocketLiveConnection(
    ticket: () async {
      final ticket = (await tickets.createLiveTicket()).data!;
      return (url: ticket.url, ticket: ticket.ticket);
    },
  );
  ref.onDispose(connection.stop);
  return connection;
});
