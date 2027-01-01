import 'dart:async';

import 'package:mobile/data/repositories/calls/call_repository.dart';
import 'package:mobile/domain/models/call.dart';
import 'package:mobile/domain/models/chat.dart';

/// Calls in memory, set by hand.
class CallRepositoryFake implements CallRepository {
  final _changes = StreamController<CallSnapshot>.broadcast(sync: true);
  final _notices = StreamController<CallNotice>.broadcast(sync: true);

  /// What was called, in order.
  final calls = <String>[];

  @override
  CallSnapshot current = const CallSnapshot();

  @override
  Stream<CallSnapshot> get changes => _changes.stream;

  @override
  Stream<CallNotice> get notices => _notices.stream;

  /// The state changes.
  void emit(CallSnapshot next) {
    current = next;
    _changes.add(next);
  }

  /// Something is said.
  void say(CallNotice notice) => _notices.add(notice);

  Future<void> _done(String call) async => calls.add(call);

  @override
  Future<void> start() => _done('start');

  @override
  Future<void> refresh() => _done('refresh');

  @override
  void setInFront({required bool value}) => calls.add('inFront $value');

  @override
  Future<void> call(Conversation conversation, {required bool video}) =>
      _done('call ${conversation.id} $video');

  @override
  Future<void> join(String callId) => _done('join $callId');

  @override
  Future<void> accept() => _done('accept');

  @override
  Future<void> reject() => _done('reject');

  @override
  Future<void> confirmRecording() => _done('confirmRecording');

  @override
  Future<void> hangUp() => _done('hangUp');

  @override
  Future<void> endForAll() => _done('endForAll');

  @override
  Future<void> answerFromSystem(String callId) => _done('answer $callId');

  @override
  Future<void> rejectFromSystem(String callId) => _done('decline $callId');

  @override
  Future<void> toggleMicrophone() => _done('microphone');

  @override
  Future<void> toggleCamera() => _done('camera');

  @override
  Future<void> switchCamera() => _done('switchCamera');

  @override
  Future<void> toggleSpeaker() => _done('speaker');

  @override
  Future<void> toggleScreen() => _done('screen');

  @override
  Future<void> mute(String userId, CallSource source) =>
      _done('mute $userId ${source.name}');

  @override
  Future<void> remove(String userId) => _done('remove $userId');

  @override
  Future<void> dispose() => _done('dispose');
}
