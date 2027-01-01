import 'dart:async';

import 'package:mobile/data/services/system_calls.dart';

/// The phone's call screen, without a phone.
class SystemCallsFake implements SystemCalls {
  final _actions = StreamController<SystemCallAction>.broadcast(sync: true);

  /// What was called, in order.
  final calls = <String>[];

  /// What was answered while the app wasn't running.
  var waiting = <String>[];

  @override
  Stream<SystemCallAction> get actions => _actions.stream;

  /// The person taps a button there.
  void tap(String callId, {required bool accept}) =>
      _actions.add((callId: callId, isAccept: accept));

  @override
  Future<List<String>> answered() async => waiting;

  @override
  Future<void> ring({
    required String callId,
    required String name,
    required bool video,
    required bool recorded,
  }) async => calls.add('ring $callId $name $video $recorded');

  @override
  Future<void> end(String callId) async => calls.add('end $callId');

  @override
  Future<void> endAll() async => calls.add('endAll');

  @override
  Future<void> askFullScreen() async => calls.add('askFullScreen');
}
