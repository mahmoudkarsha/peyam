import 'dart:async';

import 'package:mobile/data/repositories/notifications/notification_repository.dart';
import 'package:mobile/domain/models/push.dart';

/// Notifications set by hand.
class NotificationRepositoryFake implements NotificationRepository {
  final _changes = StreamController<PushStatus>.broadcast(sync: true);
  final _opened = StreamController<PushTarget>.broadcast(sync: true);
  final _received = StreamController<String>.broadcast(sync: true);

  /// What was called, in order.
  final calls = <String>[];

  @override
  PushStatus current = PushStatus.unavailable;

  @override
  Stream<PushStatus> get changes => _changes.stream;

  @override
  Stream<PushTarget> get opened => _opened.stream;

  @override
  Stream<String> get received => _received.stream;

  /// The status changes.
  void set(PushStatus status) {
    current = status;
    _changes.add(status);
  }

  /// A notification is tapped.
  void tap(PushTarget target) => _opened.add(target);

  /// One arrives while the app is open.
  void arrive(String type) => _received.add(type);

  @override
  Future<void> start(String userId) async => calls.add('start $userId');

  @override
  Future<void> stop() async => calls.add('stop');

  @override
  Future<void> enable() async {
    calls.add('enable');
    set(PushStatus.on);
  }

  @override
  Future<void> disable() async {
    calls.add('disable');
    set(PushStatus.off);
  }

  @override
  Future<PushTarget?> startedBy() async => null;
}
