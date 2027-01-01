import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/data/services/live_connection.dart';
import 'package:socket_io_client/socket_io_client.dart' as io;

class _Socket implements io.Socket {
  void Function(String, dynamic)? any;
  void Function(dynamic)? gone;
  void Function(dynamic)? refused;
  bool isConnecting = false;
  bool isDisposed = false;

  /// The server sends.
  void receive(String type, [Object? data]) => any?.call(type, data);

  @override
  dynamic noSuchMethod(Invocation invocation) {
    final first = invocation.positionalArguments.firstOrNull;
    switch (invocation.memberName) {
      case #onAny:
        any = (type, data) => (first as dynamic)(type, data);
        return this;
      // `onDisconnect` and `onConnectError` of the library come here.
      case #on:
        final handler = invocation.positionalArguments[1] as dynamic;
        if (first == 'disconnect') gone = (data) => handler(data);
        if (first == 'connect_error') refused = (data) => handler(data);
        return () {};
      case #connect:
        isConnecting = true;
        return this;
      case #dispose:
        isDisposed = true;
    }
    return null;
  }
}

void main() {
  late List<_Socket> sockets;
  late List<String> tickets;
  late int asked;
  late bool refuses;
  late SocketLiveConnection live;
  late List<String> ended;

  setUp(() {
    sockets = [];
    tickets = [];
    asked = 0;
    refuses = false;
    live = SocketLiveConnection(
      ticket: () async {
        asked++;
        if (refuses) throw Exception('no ticket');
        return (url: 'https://live.example.com', ticket: 'ticket-$asked');
      },
      newSocket: (_, ticket) {
        tickets.add(ticket);
        final socket = _Socket();
        sockets.add(socket);
        return socket;
      },
    );
    ended = [];
    live.ended.listen(ended.add);
  });

  tearDown(() => live.stop());

  testWidgets('every connection has a ticket of its own', (tester) async {
    live.start();
    await tester.pump();
    sockets.single.receive('READY');
    expect(live.isConnected, isTrue);

    sockets.single.gone!(null);
    expect(live.isConnected, isFalse);
    expect(sockets.single.isDisposed, isTrue);
    await tester.pump(const Duration(seconds: 2));

    expect(tickets, ['ticket-1', 'ticket-2']);
    live.stop();
  });

  testWidgets('waits 1, 2, 4 and up to 30 seconds', (tester) async {
    refuses = true;
    live.start();
    await tester.pump();

    for (final seconds in [1, 2, 4, 8, 16, 30, 30]) {
      final before = asked;
      var waited = 0;
      while (asked == before && waited < 40000) {
        await tester.pump(const Duration(milliseconds: 100));
        waited += 100;
      }
      // The random part is under a second.
      expect(
        waited,
        inInclusiveRange(seconds * 1000, seconds * 1000 + 1100),
        reason: 'try ${before + 1}',
      );
    }
    live.stop();
  });

  testWidgets('tries at once when asked', (tester) async {
    refuses = true;
    live.start();
    await tester.pump();

    live.reconnectNow();
    await tester.pump();

    expect(asked, 2);
    live.stop();
  });

  for (final reason in reconnectReasons) {
    testWidgets('connects again when the server stops ($reason)', (
      tester,
    ) async {
      live.start();
      await tester.pump();
      sockets.single
        ..receive('READY')
        ..receive('ENDED', {'reason': reason});
      await tester.pump(const Duration(seconds: 2));

      expect(sockets, hasLength(2));
      expect(ended, isEmpty);
      live.stop();
    });
  }

  testWidgets('stays closed after another reason', (tester) async {
    live.start();
    await tester.pump();
    sockets.single
      ..receive('READY')
      ..receive('ENDED', {'reason': 'SIGNED_OUT'});
    await tester.pump(const Duration(minutes: 2));

    expect(ended, ['SIGNED_OUT']);
    expect(sockets, hasLength(1));
    expect(live.isConnected, isFalse);
  });

  testWidgets('nothing happens after stop', (tester) async {
    final events = <String>[];
    live.events.listen((e) => events.add(e.type));
    live.start();
    await tester.pump();
    live.stop();

    sockets.single
      ..receive('READY')
      ..receive('MESSAGE_CREATED', <String, Object>{});
    sockets.single.gone?.call(null);
    live.reconnectNow();
    await tester.pump(const Duration(minutes: 2));

    expect(events, isEmpty);
    expect(asked, 1);
    expect(await live.send('CALL_HANG_UP', {}), isNull);
  });
}
