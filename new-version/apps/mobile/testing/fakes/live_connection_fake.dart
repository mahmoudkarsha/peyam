import 'dart:async';

import 'package:mobile/data/services/live_connection.dart';

/// A live connection that a test drives by hand.
class LiveConnectionFake implements LiveConnection {
  final _events = StreamController<LiveEvent>.broadcast(sync: true);
  final _connected = StreamController<bool>.broadcast(sync: true);
  final _ended = StreamController<String>.broadcast(sync: true);

  /// What was called and sent, in order.
  final calls = <String>[];

  /// The payloads of [send].
  final sent = <(String, Map<String, dynamic>)>[];

  /// What [send] answers.
  Map<String, dynamic>? Function(String type, Map<String, dynamic> data)?
  answer;

  @override
  bool isConnected = false;

  @override
  Stream<LiveEvent> get events => _events.stream;

  @override
  Stream<bool> get connected => _connected.stream;

  @override
  Stream<String> get ended => _ended.stream;

  /// The server sends something.
  void emit(String type, Map<String, dynamic> data) =>
      _events.add((type: type, data: data));

  /// `READY`, or the connection is gone.
  void setConnected({required bool value}) {
    isConnected = value;
    _connected.add(value);
  }

  /// `ENDED` for good.
  void end(String reason) => _ended.add(reason);

  @override
  void start() => calls.add('start');

  @override
  void stop() {
    calls.add('stop');
    isConnected = false;
  }

  @override
  void reconnectNow() => calls.add('reconnectNow');

  @override
  Future<Map<String, dynamic>?> send(
    String type,
    Map<String, dynamic> data,
  ) async {
    sent.add((type, data));
    return isConnected ? answer?.call(type, data) : null;
  }
}
