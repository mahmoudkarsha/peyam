import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/chat/chat_scope.dart';
import 'package:mobile/data/repositories/notice/notice_repository.dart';
import 'package:mobile/domain/models/notice.dart';

/// The notice that the person must confirm, of the current organization.
class RecordingNoticeViewModel extends StreamNotifier<RecordingNotice?> {
  @override
  Stream<RecordingNotice?> build() => ref.watch(chatScopeProvider) == null
      ? Stream.value(null)
      : ref.watch(noticeRepositoryProvider).watch();

  /// Confirms it. Throws an `ApiError`.
  Future<void> confirm(RecordingNotice notice) =>
      ref.read(noticeRepositoryProvider).confirm(notice);
}

/// The view model of the notice.
final recordingNoticeViewModelProvider =
    StreamNotifierProvider<RecordingNoticeViewModel, RecordingNotice?>(
      RecordingNoticeViewModel.new,
    );
