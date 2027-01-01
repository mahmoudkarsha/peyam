import 'dart:async';

import 'package:mobile/data/repositories/session/session_repository.dart';
import 'package:mobile/domain/models/session.dart';

/// A session that a test sets by hand.
class SessionRepositoryFake implements SessionRepository {
  /// Starts with [current].
  SessionRepositoryFake([this.current = const SignedOut()]);

  @override
  Session current;

  final _changes = StreamController<Session>.broadcast(sync: true);

  /// What was called, in order.
  final calls = <String>[];

  /// Thrown by the next calls, when set.
  Exception? failure;

  /// Moves to another state.
  void emit(Session next) {
    current = next;
    _changes.add(next);
  }

  Future<void> _call(String call) async {
    calls.add(call);
    if (failure case final failure?) throw failure;
  }

  @override
  String? endReason;

  @override
  void endedBecause(String reason) {
    endReason = reason;
    calls.add('endedBecause $reason');
  }

  @override
  Stream<Session> get changes => _changes.stream;

  @override
  Future<void> restore() => _call('restore');

  @override
  Future<void> signIn(String email, String password) =>
      _call('signIn $email $password');

  @override
  Future<void> verifySecondStep(String code, {required bool isRecovery}) =>
      _call('verify $code ${isRecovery ? 'recovery' : 'totp'}');

  @override
  Future<void> replaceTemporaryPassword(String current, String next) =>
      _call('replace $current $next');

  @override
  Future<void> chooseOrganization(String id) => _call('choose $id');

  @override
  Future<void> finishSecondStepSetup() => _call('finishSecondStep');

  @override
  Future<void> signOut() => _call('signOut');
}
