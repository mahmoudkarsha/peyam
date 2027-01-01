import 'dart:async';

import 'package:mobile/data/repositories/calls/call_history_repository.dart';
import 'package:mobile/domain/models/call.dart';

/// Past calls in memory.
class CallHistoryRepositoryFake implements CallHistoryRepository {
  /// What was asked for, in order.
  final calls = <String>[];

  /// All of them, the newest first.
  List<PastCall> all = [];

  /// How many come at once.
  int size = 20;

  /// Thrown by the next requests, when set.
  Exception? failure;

  final _changes = StreamController<void>.broadcast(sync: true);

  /// Says that the list changed.
  void change() => _changes.add(null);

  @override
  Stream<void> get changes => _changes.stream;

  @override
  Future<PastCallPage> page({required bool missedOnly, String? cursor}) async {
    calls.add('page $missedOnly $cursor');
    if (failure case final failure?) throw failure;
    final wanted = [
      for (final call in all)
        if (!missedOnly || call.record.missed) call,
    ];
    final from = int.parse(cursor ?? '0');
    final to = from + size;
    return (
      items: wanted.skip(from).take(size).toList(),
      nextCursor: to < wanted.length ? '$to' : null,
    );
  }

  @override
  Future<List<PastCall>> kept() async => const [];

  @override
  Future<void> dispose() => _changes.close();
}
