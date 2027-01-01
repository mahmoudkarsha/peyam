import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:mobile/data/services/live_connection.dart';
import 'package:mobile/domain/models/notice.dart';
import 'package:mobile/shared/errors/api_error.dart';
import 'package:sdk_api/sdk_api.dart' as api;

/// The notice that calls are recorded, or no longer.
abstract interface class NoticeRepository {
  /// The notice that waits to be confirmed, now and with every change.
  Stream<RecordingNotice?> watch();

  /// Confirms it. Throws an `ApiError`.
  Future<void> confirm(RecordingNotice notice);
}

/// [NoticeRepository] against the API.
class NoticeRepositoryRemote implements NoticeRepository {
  /// Listens to `RECORDING_NOTICE_CHANGED`.
  NoticeRepositoryRemote({required this._api, required this._live});

  final api.OrganizationSettingsApi _api;
  final LiveConnection _live;
  final _changes = StreamController<RecordingNotice?>.broadcast(sync: true);

  static RecordingNotice? _pending(Map<String, dynamic> json) {
    final changedAt = DateTime.tryParse('${json['changedAt']}');
    return json['status'] == 'PENDING' && changedAt != null
        ? RecordingNotice(
            recordingEnabled: json['recordingEnabled'] == true,
            changedAt: changedAt,
          )
        : null;
  }

  Future<RecordingNotice?> _load() async {
    try {
      return _pending((await _api.getRecordingNotice()).data!.toJson());
    } on ApiError {
      return null;
    }
  }

  @override
  Stream<RecordingNotice?> watch() {
    final out = StreamController<RecordingNotice?>();
    final subscriptions = <StreamSubscription<Object?>>[];
    out
      ..onListen = () {
        subscriptions
          ..add(_changes.stream.listen(out.add))
          ..add(
            _live.events.listen((event) {
              if (event.type != 'RECORDING_NOTICE_CHANGED') return;
              final notice = event.data['notice'];
              if (notice is Map) out.add(_pending(notice.cast()));
            }),
          )
          // Asked again after every connection: the change may have been missed.
          ..add(
            _live.connected.where((connected) => connected).listen((_) async {
              out.add(await _load());
            }),
          );
        unawaited(_load().then(out.add));
      }
      ..onCancel = () async {
        for (final subscription in subscriptions) {
          await subscription.cancel();
        }
      };
    return out.stream;
  }

  @override
  Future<void> confirm(RecordingNotice notice) async {
    final answer = await _api.confirmRecordingNotice(
      recordingNoticeConfirmation: api.RecordingNoticeConfirmation(
        changedAt: notice.changedAt,
      ),
    );
    _changes.add(_pending(answer.data!.toJson()));
  }
}

/// The notice repository.
final noticeRepositoryProvider = Provider<NoticeRepository>(
  (ref) => NoticeRepositoryRemote(
    api: ref.watch(apiClientProvider).sdk.getOrganizationSettingsApi(),
    live: ref.watch(liveConnectionProvider),
  ),
);
