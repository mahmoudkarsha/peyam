import 'dart:async';

import 'package:mobile/data/repositories/notice/notice_repository.dart';
import 'package:mobile/domain/models/notice.dart';

/// The recording notice in memory.
class NoticeRepositoryFake implements NoticeRepository {
  /// What was called, in order.
  final calls = <String>[];

  /// The one that waits.
  RecordingNotice? waiting;

  final _changes = StreamController<RecordingNotice?>.broadcast(sync: true);

  @override
  Stream<RecordingNotice?> watch() async* {
    yield waiting;
    yield* _changes.stream;
  }

  @override
  Future<void> confirm(RecordingNotice notice) async {
    calls.add('confirm');
    waiting = null;
    _changes.add(null);
  }
}
